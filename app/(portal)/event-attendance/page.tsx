import type { Metadata } from 'next';
import type { CSSProperties, ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AuthForm } from '@/components/auth';
import { Notice } from '@/components/common';
import { defaultAttendanceBackground } from '@/lib/attendance-background';
import { readAttendanceBackgroundUrl } from '@/lib/data/attendance-background';
import { eligible } from '@/lib/data/shared';
import { eventAttendanceClosed, eventAttendanceClosedMessage, eventAttendanceNotOpenMessage } from '@/lib/data/events';
import { findEventVenue } from '@/lib/data/event-venue';
import { query } from '@/lib/db.mts';
import { getSession, readEventCode, type EventScanAction } from '@/lib/session';
import { authErrorMessage } from '@/lib/auth-flow';
import { eventAttendancePath } from '@/lib/event-attendance-link';
import { normalizeCourse, studentOption, years } from '@/lib/student-options';
import { AttendanceForm } from './AttendanceForm';
import { EventLogo, EventOpening, type AttendanceEventHeading } from './EventOpening';

export const metadata: Metadata = {
  title: 'Event attendance | SG Attendance',
  robots: { index: false, follow: false },
  referrer: 'strict-origin',
};

async function ScanShell({
  event,
  checkingOut = false,
  attendanceSteps = false,
  showIntro = true,
  closedMessage,
  children,
}: {
  event?: AttendanceEventHeading;
  checkingOut?: boolean;
  attendanceSteps?: boolean;
  showIntro?: boolean;
  closedMessage?: string;
  children?: ReactNode;
}) {
  const backgroundUrl = await readAttendanceBackgroundUrl().catch(() => defaultAttendanceBackground);
  const background = { '--scan-background-image': `url("${backgroundUrl}")` } as CSSProperties;
  const intro = Boolean(event && showIntro);
  const opening = event ? <EventOpening event={event} checkingOut={checkingOut} closedMessage={closedMessage} compact={attendanceSteps} />
    : <div className="scan-header"><h1>Event attendance</h1></div>;
  return <div className="scan-shell" style={background} data-opening={intro ? '' : undefined} data-attendance-steps={attendanceSteps ? '' : undefined}>
    {intro && <div className="scan-intro" aria-hidden="true">
      <div className="scan-intro-heading">
        <EventLogo intro />
        <p className="scan-intro-title">CSAB-Student Government</p>
      </div>
      <div className="scan-footer scan-intro-footer"><FooterContents /></div>
    </div>}
    {attendanceSteps && opening}
    <main className="scan-container">
      {!attendanceSteps && opening}
      {children && <div className={intro ? 'scan-body-reveal' : undefined}>{children}</div>}
    </main>
    <footer className="scan-footer-strip">
      <div className="scan-footer"><FooterContents /></div>
    </footer>
  </div>;
}

function FooterContents() {
  return <>
    <div className="scan-footer-branding">
      <div className="scan-footer-branches">
        <div className="scan-footer-branch">
          <Image src="/sg-logo.png" alt="" width={40} height={40} unoptimized />
          <div><p>CSA-B Student Government</p><small>Executive Branch and Overall</small></div>
        </div>
        <div className="scan-footer-branch">
          <Image src="/legislative.jpg" alt="" width={40} height={40} />
          <div><p>CSA-B Student Senate</p><small>Legislative Branch</small></div>
        </div>
      </div>
      <div className="scan-footer-contact">
        <span className="scan-footer-contact-item">
          <Image src="/attendance-footer/envelope.svg" alt="" width={16} height={16} unoptimized />
          <span>sgcsab.edu.ph</span>
        </span>
        <span className="scan-footer-contact-item">
          <Image src="/attendance-footer/instagram.svg" alt="Instagram" width={16} height={16} unoptimized />
          <Image src="/attendance-footer/tiktok.svg" alt="TikTok" width={16} height={16} unoptimized />
          <span>@csab_sg</span>
        </span>
      </div>
    </div>
    <small>made by Xian James Longno</small>
  </>;
}

function Unavailable({ message }: { message: string }) {
  return <ScanShell>
    <div className="scan-card stack">
      <Notice error>{message}</Notice>
      <div>
        <Link href="/dashboard" className="secondary">Back to dashboard</Link>
      </div>
    </div>
  </ScanShell>;
}

export default async function EventAttendancePage({ searchParams }: {
  searchParams: Promise<{ code?: string | string[]; eventId?: string | string[]; start?: string; authError?: string; password?: string }>;
}) {
  const { code, eventId, start, authError, password } = await searchParams;
  if (typeof code !== 'string') return <Unavailable message="Scan the event QR code to open this form." />;
  const scan = readEventCode(code);
  if (!scan) return <Unavailable message="This attendance QR code is invalid. Ask event staff for the event QR code." />;
  if (password !== undefined) redirect(eventAttendancePath(code, start === '1'));
  if (eventId !== undefined && eventId !== scan.eventId) return <Unavailable message="This QR code belongs to another event." />;

  const { rows: [event] } = await query<AttendanceEventHeading & {
    target_department: string | null;
    target_course: string | null;
    target_year_level: string | null;
    require_sign_in: boolean;
    attendance_is_open: boolean;
    attendance_qr_action: EventScanAction;
    attendance_closed: boolean;
  }>(
    `select title, location, start_time, end_time, target_department, target_course, target_year_level, require_sign_in, attendance_is_open, attendance_qr_action, ${eventAttendanceClosed} as attendance_closed
     from attendance_app.events where id=$1 and is_active and attendance_mode='event_qr'`,
    [scan.eventId],
  );
  if (!event) return <Unavailable message="This event is unavailable for student QR scanning." />;
  const checkingOut = event.attendance_qr_action === 'check_out';
  if (event.attendance_closed || !event.attendance_is_open) return <ScanShell key={code} event={event} checkingOut={checkingOut}
    closedMessage={event.attendance_closed ? eventAttendanceClosedMessage : eventAttendanceNotOpenMessage} />;
  const account = await getSession();
  const user = account?.role === 'student' ? account : null;
  if (user && !eligible(event, user)) return <Unavailable message="This event is restricted to another audience." />;

  if (start !== '1') return <ScanShell key={code} event={event} checkingOut={checkingOut}>
    <form action="/event-attendance" method="get" className="scan-start-action">
      <input type="hidden" name="code" value={code} />
      <button type="submit" name="start" value="1" className="primary scan-pill-btn">
        {checkingOut ? 'Sign out' : 'Sign in'}
      </button>
    </form>
  </ScanShell>;

  if (!user && event.require_sign_in !== false) return <ScanShell key={code} event={event} checkingOut={checkingOut} showIntro={false}>
    <AuthForm embedded eventCode={code} eventTitle={event.title} error={authErrorMessage(authError)} switchingAccount={Boolean(account)} />
  </ScanShell>;

  const venue = await findEventVenue(event.location);
  const defaultValues = user ? {
    studentId: user.studentId ?? '',
    name: user.name ?? '',
    course: normalizeCourse(user.course),
    yearLevel: studentOption(user.yearLevel, years),
  } : undefined;

  return <ScanShell key={code} event={event} checkingOut={checkingOut} attendanceSteps showIntro={false}>
    <AttendanceForm
      key={code}
      code={code}
      eventId={scan.eventId}
      venue={venue}
      startTime={event.start_time}
      endTime={event.end_time}
      checkingOut={checkingOut}
      signedIn={Boolean(user)}
      defaultValues={defaultValues}
    />
  </ScanShell>;
}

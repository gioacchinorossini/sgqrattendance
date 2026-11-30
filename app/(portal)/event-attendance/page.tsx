import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AuthForm } from '@/components/auth';
import { Notice } from '@/components/common';
import { eligible } from '@/lib/data/shared';
import { eventAttendanceClosed, eventAttendanceClosedMessage, eventAttendanceNotOpenMessage } from '@/lib/data/events';
import { findEventVenue } from '@/lib/data/event-venue';
import { query } from '@/lib/db.mts';
import { getSession, readEventCode } from '@/lib/session';
import { authErrorMessage } from '@/lib/auth-flow';
import { eventAttendancePath } from '@/lib/event-attendance-link';
import { normalizeCourse, studentOption, years } from '@/lib/student-options';
import { AttendanceForm } from './AttendanceForm';
import { EventOpening, type AttendanceEventHeading } from './EventOpening';

export const metadata: Metadata = {
  title: 'Event attendance | SG Attendance',
  robots: { index: false, follow: false },
  referrer: 'strict-origin',
};

function ScanShell({
  event,
  checkingOut = false,
  closedMessage,
  children,
}: {
  event?: AttendanceEventHeading;
  checkingOut?: boolean;
  closedMessage?: string;
  children?: ReactNode;
}) {
  return <div className="scan-shell">
    <main className="scan-container">
      {event ? <EventOpening event={event} checkingOut={checkingOut} closedMessage={closedMessage} /> : <div className="scan-header"><h1>Event attendance</h1></div>}
      {children && <div className={event ? 'scan-body-reveal' : undefined}>{children}</div>}
    </main>
  </div>;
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
  searchParams: Promise<{ code?: string | string[]; eventId?: string | string[]; authError?: string; password?: string }>;
}) {
  const { code, eventId, authError, password } = await searchParams;
  if (typeof code !== 'string') return <Unavailable message="Scan the event QR code to open this form." />;
  const scan = readEventCode(code);
  if (!scan) return <Unavailable message="This attendance QR code is invalid. Ask event staff for the event QR code." />;
  if (password !== undefined) redirect(eventAttendancePath(code));
  if (eventId !== undefined && eventId !== scan.eventId) return <Unavailable message="This QR code belongs to another event." />;

  const { rows: [event] } = await query<AttendanceEventHeading & {
    target_department: string | null;
    target_course: string | null;
    target_year_level: string | null;
    require_sign_in: boolean;
    attendance_is_open: boolean;
    attendance_closed: boolean;
  }>(
    `select title, location, start_time, end_time, target_department, target_course, target_year_level, require_sign_in, attendance_is_open, ${eventAttendanceClosed} as attendance_closed
     from attendance_app.events where id=$1 and is_active and attendance_mode='event_qr'`,
    [scan.eventId],
  );
  if (!event) return <Unavailable message="This event is unavailable for student QR scanning." />;
  const checkingOut = scan.action === 'check_out';
  if (event.attendance_closed || !event.attendance_is_open) return <ScanShell event={event} checkingOut={checkingOut}
    closedMessage={event.attendance_closed ? eventAttendanceClosedMessage : eventAttendanceNotOpenMessage} />;
  const account = await getSession();
  const user = account?.role === 'student' ? account : null;
  if (user && !eligible(event, user)) return <Unavailable message="This event is restricted to another audience." />;

  if (!user && event.require_sign_in !== false) return <ScanShell event={event} checkingOut={checkingOut}>
    <AuthForm embedded eventCode={code} eventTitle={event.title} error={authErrorMessage(authError)} switchingAccount={Boolean(account)} />
  </ScanShell>;

  const venue = await findEventVenue(event.location);
  const defaultValues = user ? {
    studentId: user.studentId ?? '',
    name: user.name ?? '',
    course: normalizeCourse(user.course),
    yearLevel: studentOption(user.yearLevel, years),
  } : undefined;

  return <ScanShell event={event} checkingOut={checkingOut}>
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

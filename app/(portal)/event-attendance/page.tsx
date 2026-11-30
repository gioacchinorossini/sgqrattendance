import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AuthForm, Brand } from '@/components/auth';
import { Notice } from '@/components/common';
import { eligible } from '@/lib/data/shared';
import { eventAttendanceClosed, eventAttendanceClosedMessage, eventAttendanceNotOpenMessage } from '@/lib/data/events';
import { query } from '@/lib/db.mts';
import { getSession, readEventCode } from '@/lib/session';
import { authErrorMessage } from '@/lib/auth-flow';
import { eventAttendancePath } from '@/lib/event-attendance-link';
import { normalizeCourse, studentOption, years } from '@/lib/student-options';
import { AttendanceForm } from './AttendanceForm';

export const metadata: Metadata = {
  title: 'Event attendance | SG Attendance',
  robots: { index: false, follow: false },
  referrer: 'strict-origin',
};

function ScanShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
}) {
  return <div className="scan-shell">
    <header className="scan-topbar">
      <Brand />
      <span className="scan-sy-pill">S.Y. 2026-2027</span>
    </header>
    <main className="scan-container">
      <div className="scan-header">
        <h1>
          <svg className="scan-header-icon" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
            <circle cx="12" cy="13" r="3" />
          </svg>
          <span>{title}</span>
        </h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {children}
    </main>
  </div>;
}

function Unavailable({ message }: { message: string }) {
  return <ScanShell title="Fill Attendance" subtitle="Event attendance">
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

  const { rows: [event] } = await query(
    `select title, location, target_department, target_course, target_year_level, require_sign_in, attendance_is_open, ${eventAttendanceClosed} as attendance_closed
     from attendance_app.events where id=$1 and is_active and attendance_mode='event_qr'`,
    [scan.eventId],
  );
  if (!event) return <Unavailable message="This event is unavailable for student QR scanning." />;
  if (event.attendance_closed) return <Unavailable message={eventAttendanceClosedMessage} />;
  if (!event.attendance_is_open) return <Unavailable message={eventAttendanceNotOpenMessage} />;
  const account = await getSession();
  const user = account?.role === 'student' ? account : null;
  if (!user && event.require_sign_in !== false) return <AuthForm eventCode={code} eventTitle={event.title}
    error={authErrorMessage(authError)} switchingAccount={Boolean(account)} />;
  if (user && !eligible(event, user)) return <Unavailable message="This event is restricted to another audience." />;

  const checkingOut = scan.action === 'check_out';
  const defaultValues = user ? {
    studentId: user.studentId ?? '',
    name: user.name ?? '',
    course: normalizeCourse(user.course),
    yearLevel: studentOption(user.yearLevel, years),
  } : undefined;

  return <ScanShell
    title="Fill Attendance"
    subtitle={<><strong>{checkingOut ? 'Event Check-out' : 'Event Check-in'}</strong> · {event.title}</>}
  >
    <AttendanceForm
      key={code}
      code={code}
      eventId={scan.eventId}
      eventTitle={event.title}
      eventLocation={event.location ?? ''}
      checkingOut={checkingOut}
      signedIn={Boolean(user)}
      defaultValues={defaultValues}
    />
  </ScanShell>;
}

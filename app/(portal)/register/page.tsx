import { redirect } from 'next/navigation';
import { getSession, readEventCode } from '@/lib/session';
import { eventAttendancePath } from '@/lib/event-attendance-link';
import { AuthForm } from '@/components/auth';
import { authErrorMessage } from '@/lib/auth-flow';

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ eventCode?: string; authError?: string; password?: string }> }) {
  const { eventCode, authError, password } = await searchParams;
  const validCode = readEventCode(eventCode) ? eventCode : undefined;
  if (password !== undefined) redirect('/register' + (validCode ? '?' + new URLSearchParams({ eventCode: validCode }) : ''));
  const user = await getSession();
  if (user && (!validCode || user.role === 'student')) redirect(validCode ? eventAttendancePath(validCode, true) : '/dashboard');
  return <AuthForm register eventCode={validCode} error={authErrorMessage(authError)} switchingAccount={Boolean(user)} />;
}

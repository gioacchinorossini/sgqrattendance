import { redirect } from 'next/navigation';
import { getSession, readEventCode } from '@/lib/session';
import { eventAttendancePath } from '@/lib/event-attendance-link';
import { AuthForm } from '@/components/auth';
import { authErrorMessage } from '@/lib/auth-flow';

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ eventCode?: string; authError?: string; password?: string }> }) {
  const { eventCode, authError, password } = await searchParams;
  const validCode = readEventCode(eventCode) ? eventCode : undefined;
  if (password !== undefined) redirect('/register' + (validCode ? '?' + new URLSearchParams({ eventCode: validCode }) : ''));
  if (await getSession()) redirect(validCode ? eventAttendancePath(validCode) : '/dashboard');
  return <AuthForm register eventCode={validCode} error={authErrorMessage(authError)} />;
}

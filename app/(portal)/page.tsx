import { redirect } from 'next/navigation';
import { getSession } from '@/lib/session';
import { AuthForm } from '@/components/auth';
import { authErrorMessage } from '@/lib/auth-flow';

export default async function Home({ searchParams }: { searchParams: Promise<{ authError?: string; password?: string }> }) {
  const { authError, password } = await searchParams;
  if (password !== undefined) redirect('/');
  if (await getSession()) redirect('/dashboard');
  return <AuthForm error={authErrorMessage(authError)} />;
}

import { redirect } from 'next/navigation';
import { AdminLoginForm } from '@/admin-ui/login-form';
import { getSession } from '@/lib/session';
import { authErrorMessage } from '@/lib/auth-flow';

export default async function AdminLoginPage({ searchParams }: { searchParams: Promise<{ authError?: string; password?: string; passwordChanged?: string }> }) {
  const { authError, password, passwordChanged } = await searchParams;
  if (password !== undefined) redirect('/admin/login');
  if ((await getSession())?.role === 'admin') redirect('/admin');
  return <AdminLoginForm error={authErrorMessage(authError)} passwordChanged={passwordChanged === '1'} />;
}

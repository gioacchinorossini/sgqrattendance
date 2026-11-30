import { redirect } from 'next/navigation';
import { getSession } from '@/lib/session';
import { Dashboard } from '@/components/dashboard';

export default async function DashboardPage() {
  const user = await getSession();
  if (!user) redirect('/');
  if (user.role === 'admin') redirect('/admin');
  return <Dashboard user={user} />;
}

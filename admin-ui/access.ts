import { cache } from 'react';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/session';

export const requireAdmin = cache(async () => {
  const user = await getSession();
  if (!user) redirect('/admin/login');
  if (user.role !== 'admin') redirect('/dashboard');
  return user;
});

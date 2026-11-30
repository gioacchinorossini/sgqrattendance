import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { AdminDocument } from '@/admin-ui/document';
import { AdminFrame } from '@/admin-ui/frame';
import { requireAdmin } from '@/admin-ui/access';

export const metadata: Metadata = {
  title: 'CABECS Attendance',
  icons: { icon: '/admin-assets/favicon.png' },
};

export default async function AdminDashboardLayout({ children }: { children: ReactNode }) {
  const user = await requireAdmin();
  return <AdminDocument dashboard>
    <AdminFrame username={user.name}>{children}</AdminFrame>
  </AdminDocument>;
}

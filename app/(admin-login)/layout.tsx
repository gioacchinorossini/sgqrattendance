import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { AdminDocument } from '@/admin-ui/document';

export const metadata: Metadata = {
  title: 'Administrator sign-in · CABECS Attendance',
  icons: { icon: '/admin-assets/favicon.png' },
};

export default function AdminLoginLayout({ children }: { children: ReactNode }) {
  return <AdminDocument>{children}</AdminDocument>;
}

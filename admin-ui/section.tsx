import type { ReactNode } from 'react';
import { requireAdmin } from './access';
import { AdminSectionRuntime } from './section-runtime';

export type AdminSectionName = 'dashboard' | 'events' | 'attendance' | 'users' |
  'surveys' | 'qr-scanner' | 'rfid-scanner' | 'reports' | 'settings';

export async function AdminSection({ name, children }: {
  name?: AdminSectionName;
  children: ReactNode;
}) {
  await requireAdmin();
  return <>
    {children}
    {name && <AdminSectionRuntime name={name} />}
  </>;
}

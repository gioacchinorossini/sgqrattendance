import type { ReactNode } from 'react';
import { requireAdmin } from './access';
import { AdminSectionRuntime } from './section-runtime';

export type AdminSectionName = 'qr-scanner' | 'rfid-scanner';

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

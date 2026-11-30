'use client';

import { useCallback, useLayoutEffect } from 'react';
import type { AdminSectionName } from './section';
import type { AdminController } from './controller';

const sections = {
  dashboard: () => import('@/app/(admin-dashboard)/admin/controller'),
  events: () => import('@/app/(admin-dashboard)/admin/events/controller'),
  attendance: () => import('@/app/(admin-dashboard)/admin/attendance/controller'),
  users: () => import('@/app/(admin-dashboard)/admin/students/controller'),
  surveys: () => import('@/app/(admin-dashboard)/admin/surveys/controller'),
  reports: () => import('@/app/(admin-dashboard)/admin/reports/controller'),
  settings: () => import('@/app/(admin-dashboard)/admin/settings/controller'),
  'qr-scanner': () => import('@/app/(admin-dashboard)/admin/qr-scanner/controller'),
  'rfid-scanner': () => import('@/app/(admin-dashboard)/admin/rfid-scanner/controller'),
} satisfies Record<AdminSectionName, () => Promise<{ default: new () => AdminController }>>;

export function AdminSectionRuntime({ name }: { name: AdminSectionName }) {
  const load = useCallback(async () => {
    const { default: Controller } = await sections[name]();
    return new Controller();
  }, [name]);
  return <ControllerRuntime load={load} />;
}

export function ControllerRuntime({ load }: { load: () => Promise<AdminController> }) {
  useLayoutEffect(() => {
    let active = true;
    let controller: AdminController | undefined;
    const errorMessage = document.createElement('p');

    void load().then(instance => {
      if (!active) return;
      controller = instance;
      controller.start();
    }).catch(error => {
      if (!active) return;
      console.error('Unable to start admin section:', error);
      errorMessage.className = 'alert alert-danger';
      errorMessage.setAttribute('role', 'alert');
      errorMessage.textContent = 'This section could not load. Try refreshing the page.';
      document.getElementById('content')?.prepend(errorMessage);
    });

    return () => {
      active = false;
      controller?.dispose();
      errorMessage.remove();
    };
  }, [load]);

  return null;
}

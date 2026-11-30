'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { requireAdmin } from '@/admin-ui/access';
import { updateSettings } from '@/lib/data/settings';
import { ApiError } from '@/lib/data/shared';
import { changeAdminPassword } from '@/lib/data/users';
import { sessionCookie } from '@/lib/session';

export type AttendanceSettings = { enabled: boolean; minutes: string; frequency: string };

export async function updateAdminPassword(_previous: string, form: FormData) {
  const admin = await requireAdmin();
  try {
    await changeAdminPassword(admin.id, form.get('currentPassword'), form.get('newPassword'), form.get('confirmPassword'));
  } catch (error) {
    if (error instanceof ApiError) return error.message;
    console.error('Unable to change administrator password', error instanceof Error ? error.name : 'Unknown error');
    return 'Unable to change your password. Try again.';
  }
  (await cookies()).delete(sessionCookie);
  redirect('/admin/login?passwordChanged=1');
}

export async function saveAttendanceSettings(values: AttendanceSettings) {
  await requireAdmin();
  try {
    await updateSettings({ settings: {
      auto_status_detection: values.enabled,
      late_grace_period: values.minutes?.trim() ? Number(values.minutes) : NaN,
      update_frequency: values.frequency,
    } });
    return { savedAt: new Date().toISOString() };
  } catch (error) {
    if (!(error instanceof ApiError)) console.error('Unable to save attendance settings', error);
    return { error: error instanceof ApiError ? error.message : 'Unable to save the settings. Try again.' };
  }
}

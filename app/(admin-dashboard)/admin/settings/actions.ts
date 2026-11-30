'use server';

import { requireAdmin } from '@/admin-ui/access';
import { updateSettings } from '@/lib/data/settings';
import { ApiError } from '@/lib/data/shared';

export type AttendanceSettings = { enabled: boolean; minutes: string; frequency: string };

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

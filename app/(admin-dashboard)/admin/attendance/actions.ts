'use server';

import { requireAdmin } from '@/admin-ui/access';
import { updateAttendance } from '@/lib/data/attendance';
import { ApiError } from '@/lib/data/shared';

export async function saveAttendanceRecord(id: string, form: FormData) {
  const user = await requireAdmin();
  try {
    return await updateAttendance({
      id, status: form.get('status'), notes: form.get('notes'), course: form.get('course'), yearLevel: form.get('yearLevel'),
    }, user);
  } catch (error) {
    if (!(error instanceof ApiError)) console.error('Unable to update attendance', error);
    return { error: error instanceof ApiError ? error.message : 'Unable to update attendance. Try again.' };
  }
}

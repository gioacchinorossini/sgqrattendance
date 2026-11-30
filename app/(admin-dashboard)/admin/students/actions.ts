'use server';

import { requireAdmin } from '@/admin-ui/access';
import { listAttendance } from '@/lib/data/attendance';
import { ApiError } from '@/lib/data/shared';
import { register, updateUser } from '@/lib/data/users';

export async function saveUser(userId: string | null, form: FormData) {
  await requireAdmin();
  const fields = Object.fromEntries(form);
  try {
    if (userId) return await updateUser({ ...fields, id: userId });
    const { user } = await register({ ...fields, studentId: fields.student_id }, true);
    const { studentId, yearLevel, createdAt, updatedAt, ...rest } = user;
    return { user: { ...rest, student_id: studentId, year_level: yearLevel, created_at: createdAt, updated_at: updatedAt } };
  } catch (error) {
    if (error instanceof ApiError) return { error: error.message };
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === '23505') {
      return { error: 'That email address or student ID is already in use.' };
    }
    console.error('Unable to save user', error);
    return { error: 'Unable to save the user. Try again.' };
  }
}

export async function readUserAttendance(userId: string) {
  const user = await requireAdmin();
  return listAttendance('by_user', new URLSearchParams({ userId }), user);
}

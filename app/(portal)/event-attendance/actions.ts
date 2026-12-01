'use server';

import { scanEventCode } from '@/lib/data/attendance';
import { ApiError } from '@/lib/data/shared';
import { getSession } from '@/lib/session';

export type SubmissionResult = {
  ok: boolean;
  message: string;
  record?: {
    studentId: string;
    studentName: string;
    course: string;
    yearLevel: string;
    section: string;
    status: string;
    action: 'check_in' | 'check_out';
  };
} | null;

function coordinate(value: FormDataEntryValue | null) {
  return typeof value === 'string' && value.trim() !== '' ? Number(value) : undefined;
}

export async function submitEventAttendance(_previous: SubmissionResult, form: FormData): Promise<SubmissionResult> {
  try {
    const account = await getSession();
    const user = account?.role === 'student' ? account : null;
    const { action, attendance } = await scanEventCode({
      code: form.get('code'),
      eventId: form.get('eventId'),
      action: form.get('action'),
      studentId: form.get('studentId'),
      name: form.get('name'),
      course: form.get('course'),
      yearLevel: form.get('yearLevel'),
      section: form.get('section'),
      latitude: coordinate(form.get('latitude')),
      longitude: coordinate(form.get('longitude')),
    }, user);
    return {
      ok: true,
      message: action === 'check_in' ? 'Check-in recorded.' : 'Check-out recorded.',
      record: {
        studentId: String(attendance.studentNumber ?? form.get('studentId') ?? ''),
        studentName: String(attendance.studentName ?? form.get('name') ?? ''),
        course: String(attendance.course ?? form.get('course') ?? ''),
        yearLevel: String(attendance.yearLevel ?? form.get('yearLevel') ?? ''),
        section: String(attendance.section ?? form.get('section') ?? ''),
        status: String(attendance.status ?? 'present'),
        action: action === 'check_out' ? 'check_out' : 'check_in',
      },
    };
  } catch (error) {
    if (error instanceof ApiError) return { ok: false, message: error.message };
    console.error('Unable to record event attendance:', error instanceof Error ? error.name : 'Unknown error');
    return { ok: false, message: 'Unable to save attendance. Try again.' };
  }
}

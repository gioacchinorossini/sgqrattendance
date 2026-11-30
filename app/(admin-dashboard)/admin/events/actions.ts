'use server';

import { requireAdmin } from '@/admin-ui/access';
import { deleteEvent, saveEvent, setAttendanceOpen, type EventRecord } from '@/lib/data/events';
import { deleteAttendance, listAttendance } from '@/lib/data/attendance';
import { ApiError } from '@/lib/data/shared';

export type EventSaveResult = { event: EventRecord; error?: never } | { event?: never; error: string } | null;

function actionError(error: unknown, message: string) {
  if (error instanceof ApiError) return error.message;
  console.error(message, error);
  return message;
}

export async function submitEvent(eventId: string | null, _previous: EventSaveResult, form: FormData): Promise<EventSaveResult> {
  const user = await requireAdmin();
  try {
    const fields = Object.fromEntries(form);
    const { event } = await saveEvent({
      ...fields, id: eventId, is_active: eventId === null || fields.is_active === 'on',
      require_sign_in: fields.attendance_mode !== 'event_qr' || fields.require_sign_in !== 'false',
    }, user, eventId !== null);
    return { event };
  } catch (error) {
    return { error: actionError(error, 'Unable to save the event. Try again.') };
  }
}

export async function changeAttendanceAvailability(eventId: string, open: boolean): Promise<NonNullable<EventSaveResult>> {
  await requireAdmin();
  try {
    return await setAttendanceOpen(eventId, open);
  } catch (error) {
    return { error: actionError(error, 'Unable to update attendance availability. Try again.') };
  }
}

export async function removeEvent(eventId: string) {
  await requireAdmin();
  try {
    await deleteEvent({ id: eventId });
    return {};
  } catch (error) {
    return { error: actionError(error, 'Unable to delete the event. Try again.') };
  }
}

export async function eventAttendees(eventId: string) {
  await requireAdmin();
  try {
    return await listAttendance('by_event', new URLSearchParams({ eventId }), undefined, true);
  } catch (error) {
    return { error: actionError(error, 'Unable to load the attendees. Try again.') };
  }
}

export async function removeEventAttendance(attendanceId: string) {
  await requireAdmin();
  try {
    await deleteAttendance({ attendanceId });
    return {};
  } catch (error) {
    return { error: actionError(error, 'Unable to delete the attendance record. Try again.') };
  }
}

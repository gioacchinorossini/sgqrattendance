'use server';

import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/admin-ui/access';
import { referenceList } from '@/lib/data/settings';
import { ApiError } from '@/lib/data/shared';

export type OrganizerActionResult = { ok: boolean; message: string } | null;

function field(form: FormData, name: string) {
  const value = form.get(name);
  return typeof value === 'string' ? value : undefined;
}

export async function saveOrganizer(_previous: OrganizerActionResult, form: FormData): Promise<OrganizerActionResult> {
  await requireAdmin();
  try {
    await referenceList('organizers', 'create', {
      name: field(form, 'name'),
      description: field(form, 'description'),
    });
  } catch (error) {
    if (error instanceof ApiError) return { ok: false, message: error.message };
    console.error('Unable to add organizer:', error);
    return { ok: false, message: 'Unable to add the organizer. Try again.' };
  }
  revalidatePath('/admin/organizers');
  return { ok: true, message: 'Organizer added.' };
}

export async function removeOrganizer(_previous: OrganizerActionResult, form: FormData): Promise<OrganizerActionResult> {
  await requireAdmin();
  try {
    await referenceList('organizers', 'delete', { id: field(form, 'id') });
  } catch (error) {
    if (error instanceof ApiError) return { ok: false, message: error.message };
    console.error('Unable to delete organizer:', error);
    return { ok: false, message: 'Unable to delete the organizer. Try again.' };
  }
  revalidatePath('/admin/organizers');
  return { ok: true, message: 'Organizer deleted.' };
}

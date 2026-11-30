'use server';

import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/admin-ui/access';
import { ApiError } from '@/lib/data/shared';
import { createSurvey, deleteSurvey, surveyDetails, surveyResponses, surveyStats } from '@/lib/data/surveys';

export type SurveyDraft = {
  event_id: string; title: string; description: string;
  questions: { text: string; type: string; options: string[] }[];
};

function reportError(error: unknown, message: string) {
  if (error instanceof ApiError) return error.message;
  console.error(message, error);
  return message;
}

export async function addSurvey(draft: SurveyDraft) {
  const user = await requireAdmin();
  try {
    const { survey } = await createSurvey(draft, user);
    revalidatePath('/admin/surveys');
    return { survey };
  } catch (error) {
    return { error: reportError(error, 'Unable to create the survey. Try again.') };
  }
}

export async function removeSurvey(id: string) {
  await requireAdmin();
  try {
    await deleteSurvey({ id });
    revalidatePath('/admin/surveys');
    return {};
  } catch (error) {
    return { error: reportError(error, 'Unable to delete the survey. Try again.') };
  }
}

export async function readSurvey(id: string) {
  const user = await requireAdmin();
  return surveyDetails(new URLSearchParams({ survey_id: id }), user);
}

export async function readSurveyStats(id: string) {
  await requireAdmin();
  return surveyStats(new URLSearchParams({ survey_id: id }));
}

export async function readSurveyResponses(id: string) {
  await requireAdmin();
  return surveyResponses(new URLSearchParams({ survey_id: id }));
}

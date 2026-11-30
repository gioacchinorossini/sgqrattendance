import { AdminSection } from '@/admin-ui/section';
import { requireAdmin } from '@/admin-ui/access';
import { query } from '@/lib/db.mts';
import { listSurveys } from '@/lib/data/surveys';
import { Surveys } from './Surveys';

export default async function SurveysPage({ searchParams }: { searchParams: Promise<{ event?: string }> }) {
  const user = await requireAdmin();
  const [{ event }, { rows: events }] = await Promise.all([
    searchParams, query<{ id: string; title: string }>('select id, title from attendance_app.events order by start_time desc, id desc'),
  ]);
  const selected = events.find(candidate => candidate.id === event) ?? events[0];
  const { surveys } = selected ? await listSurveys(new URLSearchParams({ event_id: selected.id }), user) : { surveys: [] };
  return <AdminSection>
    <Surveys events={events} selected={selected?.id ?? ''} rows={surveys} />
  </AdminSection>;
}

import { AdminSection } from '@/admin-ui/section';
import { requireAdmin } from '@/admin-ui/access';
import { analytics, monthlyEventCounts } from '@/lib/data/events';
import { Reports } from './Reports';
import { reportChoices, reportDefaults } from './filters';

export default async function ReportsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const params = await searchParams;
  const filters = { ...reportDefaults };
  for (const name of Object.keys(filters) as (keyof typeof filters)[]) {
    const value = params[name];
    if (typeof value === 'string' && Object.hasOwn(reportChoices[name], value)) filters[name] = value;
  }
  const [data, months] = await Promise.all([analytics(new URLSearchParams(filters)), monthlyEventCounts()]);
  return <AdminSection>
    <Reports data={data} months={months} filters={filters} />
  </AdminSection>;
}

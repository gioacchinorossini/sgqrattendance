import { AdminSection } from '@/admin-ui/section';
import { requireAdmin } from '@/admin-ui/access';
import { dashboardActivity, dashboardOverview } from '@/lib/data/attendance';
import { Overview } from './Overview';

export default async function OverviewPage() {
  await requireAdmin();
  const [summary, activity] = await Promise.all([dashboardOverview(), dashboardActivity()]);
  return <AdminSection>
    <Overview summary={summary} activity={activity} />
  </AdminSection>;
}

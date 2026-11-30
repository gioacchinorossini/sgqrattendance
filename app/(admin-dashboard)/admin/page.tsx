import { AdminSection } from '@/admin-ui/section';
import { requireAdmin } from '@/admin-ui/access';
import { dashboardOverview } from '@/lib/data/attendance';
import { Overview } from './Overview';

export default async function OverviewPage() {
  await requireAdmin();
  const summary = await dashboardOverview();
  return <AdminSection name="dashboard">
    <Overview summary={summary} />
  </AdminSection>;
}

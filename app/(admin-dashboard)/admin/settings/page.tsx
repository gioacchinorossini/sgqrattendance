import { AdminSection } from '@/admin-ui/section';
import { requireAdmin } from '@/admin-ui/access';
import { readSettings } from '@/lib/data/settings';
import { now } from '@/lib/data/shared';
import { query } from '@/lib/db.mts';
import { Settings } from './Settings';

export default async function SettingsPage() {
  await requireAdmin();
  const [{ settings }, { rows: [events] }] = await Promise.all([
    readSettings(), query<{ count: number }>(`select count(*)::int as count from attendance_app.events
      where start_time >= (${now})::date and start_time < (${now})::date + 1`),
  ]);
  return <AdminSection>
    <Settings todayEvents={events.count} systemStatus={String(settings.system_status?.value ?? 'active')}
      lastUpdated={String(settings.last_settings_update?.value ?? '')} initial={{
        enabled: settings.auto_status_detection?.value === true,
        minutes: String(settings.late_grace_period?.value ?? 15),
        frequency: String(settings.update_frequency?.value ?? 'realtime'),
      }} />
  </AdminSection>;
}

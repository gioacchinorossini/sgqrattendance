import { AdminSection } from '@/admin-ui/section';
import { requireAdmin } from '@/admin-ui/access';
import { listActiveReferences } from '@/lib/data/settings';
import { Locations } from './Locations';
import { LocationModal } from './LocationModal';
import { LocationRuntime } from './LocationRuntime';

export default async function LocationsPage() {
  await requireAdmin();
  const locations = await listActiveReferences('locations');
  return <AdminSection>
    <Locations locations={locations} />
    <LocationModal />
    <LocationRuntime locations={locations} />
  </AdminSection>;
}

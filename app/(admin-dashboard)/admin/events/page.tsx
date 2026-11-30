import { AdminSection } from '@/admin-ui/section';
import { requireAdmin } from '@/admin-ui/access';
import { listEvents } from '@/lib/data/events';
import { listActiveReferences } from '@/lib/data/settings';
import { Events } from './Events';
import { LocationModal } from '../locations/LocationModal';
import { OrganizerModal } from '../organizers/OrganizerModal';

export default async function EventsPage({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  const user = await requireAdmin();
  const [{ events }, locations, organizers, { edit }] = await Promise.all([
    listEvents(user), listActiveReferences('locations'), listActiveReferences('organizers'), searchParams,
  ]);
  return <AdminSection>
    <Events initialEvents={events} initialTime={Date.now()} editId={typeof edit === 'string' ? edit : undefined}
      initialLocations={locations.map(location => location.name)} initialOrganizers={organizers.map(organizer => organizer.name)} />
    <LocationModal />
    <OrganizerModal />
  </AdminSection>;
}

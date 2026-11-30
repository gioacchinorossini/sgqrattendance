import { AdminSection } from '@/admin-ui/section';
import { Events } from './Events';
import { EventModal } from './EventModal';
import { LocationModal } from '../locations/LocationModal';
import { OrganizerModal } from '../organizers/OrganizerModal';

export default function EventsPage() {
  return <AdminSection name="events">
    <Events />
    <EventModal />
    <LocationModal />
    <OrganizerModal />
  </AdminSection>;
}

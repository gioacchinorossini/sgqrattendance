import { AdminSection } from '@/admin-ui/section';
import { requireAdmin } from '@/admin-ui/access';
import { listActiveReferences } from '@/lib/data/settings';
import { Organizers } from './Organizers';

export default async function OrganizersPage() {
  await requireAdmin();
  const organizers = await listActiveReferences('organizers');
  return <AdminSection>
    <Organizers organizers={organizers} />
  </AdminSection>;
}

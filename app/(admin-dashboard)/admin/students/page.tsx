import { AdminSection } from '@/admin-ui/section';
import { requireAdmin } from '@/admin-ui/access';
import { listUsers } from '@/lib/data/users';
import { Students } from './Students';

export default async function StudentsPage() {
  await requireAdmin();
  const { users } = await listUsers();
  return <AdminSection>
    <Students initialUsers={users} />
  </AdminSection>;
}

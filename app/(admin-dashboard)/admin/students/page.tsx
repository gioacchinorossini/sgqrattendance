import { AdminSection } from '@/admin-ui/section';
import { Students } from './Students';
import { UserModal } from './UserModal';

export default function StudentsPage() {
  return <AdminSection name="users">
    <Students />
    <UserModal />
  </AdminSection>;
}

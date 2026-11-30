import { AdminSection } from '@/admin-ui/section';
import { Attendance } from './Attendance';

export default function AttendancePage() {
  return <AdminSection name="attendance">
    <Attendance />
  </AdminSection>;
}

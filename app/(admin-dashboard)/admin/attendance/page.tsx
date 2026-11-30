import { AdminSection } from '@/admin-ui/section';
import { requireAdmin } from '@/admin-ui/access';
import { listAttendance } from '@/lib/data/attendance';
import { query } from '@/lib/db.mts';
import { Attendance } from './Attendance';

export default async function AttendancePage() {
  await requireAdmin();
  const [{ attendances }, { rows: events }] = await Promise.all([
    listAttendance('recent', new URLSearchParams()),
    query<{ id: string; title: string }>('select id,title from attendance_app.events order by start_time desc,id desc'),
  ]);
  return <AdminSection>
    <Attendance initialRecords={attendances} events={events} />
  </AdminSection>;
}

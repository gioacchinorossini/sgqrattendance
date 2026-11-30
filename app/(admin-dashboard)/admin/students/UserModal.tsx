'use client';

import { useEffect, useState, useTransition } from 'react';
import { AdminDialog } from '@/admin-ui/dialog';
import { dateText, departments, downloadCsv, genders, label, years } from '@/lib/client';
import { courseOptions, departmentForCourse, normalizeCourse, studentOption } from '@/lib/student-options';
import type { AttendanceRecord } from '@/lib/data/attendance';
import type { UserRow } from '@/lib/data/users';
import { readUserAttendance, saveUser } from './actions';

function choices(list: string[], current: string | null | undefined) {
  return [...new Set([...list, ...(current ? [current] : [])])];
}

export function UserModal({ user, onClose, onSave }: { user: UserRow | null; onClose: () => void; onSave: (user: UserRow) => void }) {
  const [error, setError] = useState('');
  const [course, setCourse] = useState(normalizeCourse(user?.course) ?? user?.course ?? '');
  const [pending, startTransition] = useTransition();
  const department = departmentForCourse(course);
  const listedYear = studentOption(user?.year_level, years);
  const savedUnlistedYear = listedYear ? null : user?.year_level;

  return <AdminDialog title={user ? 'Edit User' : 'Add User'} onClose={onClose} footer={<>
    <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
    <button type="submit" form="userEditor" className="btn btn-primary" disabled={pending}>{pending ? 'Saving…' : user ? 'Save changes' : 'Add User'}</button>
  </>}>
    <form id="userEditor" className="cabecs-form-grid" onSubmit={event => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      startTransition(async () => {
        try {
          const result = await saveUser(user?.id ?? null, form);
          if ('user' in result) onSave(result.user);
          else setError(result.error);
        } catch { setError('Unable to save the user. Try again.'); }
      });
    }}>
      <label className="form-label cabecs-form-wide">Full name *<input className="form-control" name="name" required maxLength={100} defaultValue={user?.name} /></label>
      <label className="form-label">Student ID *<input className="form-control" name="student_id" required maxLength={50} defaultValue={user?.student_id} /></label>
      <label className="form-label">Email *<input type="email" className="form-control" name="email" required maxLength={150} defaultValue={user?.email} /></label>
      {!user && <label className="form-label">Password *<input type="password" className="form-control" name="password" autoComplete="new-password" required minLength={8} /></label>}
      <label className="form-label">Role<select className="form-select" name="role" defaultValue={user?.role ?? 'student'}>
        <option value="student">Student</option><option value="officer">Officer</option><option value="admin">Administrator</option>
      </select></label>
      <label className="form-label">Course *<select name="course" className="form-select" required value={course} onChange={event => setCourse(event.target.value)}>
        <option value="">Select course</option>
        {courseOptions.map(option => <option key={option.value} value={option.value}>{option.text}</option>)}
        {course && !normalizeCourse(course) && <option value={course}>{course}</option>}
      </select></label>
      {department ? <label className="form-label">Department<input className="form-control" name="department" readOnly value={department} /></label>
        : <label className="form-label">Department<select name="department" className="form-select" defaultValue={user?.department ?? ''}>
        <option value="">Select department</option>{choices(departments, user?.department).map(value => <option key={value}>{value}</option>)}
      </select></label>}
      <label className="form-label">Year level<select name="year_level" className="form-select" defaultValue={listedYear ?? savedUnlistedYear ?? ''}>
        {savedUnlistedYear && <option value={savedUnlistedYear}>Keep current year level</option>}
        <option value="">Select year level</option>{years.map(year => <option key={year}>{year}</option>)}
      </select></label>
      <label className="form-label">Gender<select name="gender" className="form-select" defaultValue={user?.gender ?? ''}>
        <option value="">Select gender</option>{genders.map(value => <option value={value} key={value}>{label(value)}</option>)}
      </select></label>
      <label className="form-label">Birth date<input type="date" className="form-control" name="birthdate" defaultValue={user?.birthdate ?? ''} /></label>
      {error && <p className="alert alert-danger mb-0 cabecs-form-wide" role="alert">{error}</p>}
    </form>
  </AdminDialog>;
}

const historyColumns = ['Event', 'Event date', 'Check-in', 'Check-out', 'Status', 'Location'];

export function UserHistory({ user, onClose }: { user: UserRow; onClose: () => void }) {
  const [records, setRecords] = useState<AttendanceRecord[] | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    void readUserAttendance(user.id).then(result => { if (active) setRecords(result.attendances); })
      .catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [user.id]);

  return <AdminDialog wide title={`Attendance History · ${user.name}`} onClose={onClose} footer={
    <button type="button" className="btn btn-outline-secondary" disabled={!records?.length} onClick={() => downloadCsv(
      `attendance_history_${user.student_id}`, ['eventTitle', 'eventStartTime', 'eventEndTime', 'checkInTime', 'checkOutTime', 'status', 'location'],
      (records ?? []).map(row => [row.eventTitle, row.eventStartTime, row.eventEndTime, row.checkInTime, row.checkOutTime, row.status, row.location]),
    )}>Export CSV</button>
  }>
    <p className="text-muted">{[user.student_id, user.email, user.department, user.year_level].filter(Boolean).join(' · ')}</p>
    {error && <p role="alert">Unable to load the attendance history.</p>}
    {!records && !error && <p role="status">Loading attendance history…</p>}
    {records && <div className="table-responsive cabecs-table-panel"><table className="table table-bordered">
      <thead><tr>{historyColumns.map(column => <th scope="col" key={column}>{column}</th>)}</tr></thead>
      <tbody>
        {records.map(row => <tr key={row.id}>
          <td>{row.eventTitle}</td><td>{dateText(row.eventStartTime)} to {dateText(row.eventEndTime)}</td>
          <td>{dateText(row.checkInTime)}</td><td>{dateText(row.checkOutTime)}</td><td>{label(row.status)}</td><td>{row.location ?? '—'}</td>
        </tr>)}
        {!records.length && <tr><td colSpan={historyColumns.length}>No attendance records</td></tr>}
      </tbody>
    </table></div>}
  </AdminDialog>;
}

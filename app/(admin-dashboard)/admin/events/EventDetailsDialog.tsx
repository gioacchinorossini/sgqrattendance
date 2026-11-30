'use client';

import { useEffect, useState, useTransition } from 'react';
import { AdminDialog } from '@/admin-ui/dialog';
import { AttendanceBreakdown } from '@/admin-ui/breakdown';
import { dateText, departments, label, years } from '@/lib/client';
import type { AttendanceRecord } from '@/lib/data/attendance';
import type { EventRecord } from '@/lib/data/events';
import { eventAttendees, removeEventAttendance } from './actions';

function breakdown(rows: AttendanceRecord[], field: 'department' | 'yearLevel', known: string[]): [string, number][] {
  const counts = new Map(known.map(value => [value, 0]));
  for (const row of rows) {
    if (!row.status || row.status === 'absent') continue;
    const key = row[field] || 'Unknown';
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts];
}

const badges = { present: 'success', late: 'warning', absent: 'danger', left_early: 'info' };

export function EventDetailsDialog({ event, onClose }: { event: EventRecord; onClose: () => void }) {
  const [rows, setRows] = useState<AttendanceRecord[] | null>(null);
  const [error, setError] = useState('');
  const [department, setDepartment] = useState('');
  const [year, setYear] = useState('');
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    let active = true;
    void eventAttendees(event.id).then(result => {
      if (!active) return;
      if ('attendances' in result) setRows(result.attendances);
      else setError(result.error);
    }).catch(() => { if (active) setError('Unable to load the attendees. Try again.'); });
    return () => { active = false; };
  }, [event.id]);

  function remove(row: AttendanceRecord) {
    if (!window.confirm(`Delete the attendance record for ${row.studentName ?? 'this student'}?`)) return;
    setError('');
    startTransition(async () => {
      try {
        const result = await removeEventAttendance(row.id);
        if (result.error) setError(result.error);
        else setRows(current => current?.filter(item => item.id !== row.id) ?? []);
      } catch {
        setError('Unable to delete the attendance record. Try again.');
      }
    });
  }

  const shown = rows?.filter(row => (!department || row.department === department) && (!year || row.yearLevel === year));
  return <AdminDialog wide title={event.title} onClose={onClose} footer={
    <button className="btn btn-secondary" type="button" onClick={onClose}>Close details</button>
  }>
    <div className="d-flex justify-content-between align-items-start flex-wrap gap-3 mb-3">
      <div>
        <p className="mb-1">{dateText(event.start_time)} to {dateText(event.end_time)}</p>
        <p className="mb-1">{event.location || 'No location'}{event.organizer && ` · ${event.organizer}`}</p>
        {event.description && <p className="mb-1 text-break">{event.description}</p>}
        <p className="small text-muted mb-1">Created {dateText(event.created_at)}{event.updated_at && ` · Updated ${dateText(event.updated_at)}`}</p>
        {[event.target_department, event.target_course, event.target_year_level].filter(Boolean).map((item, index) =>
          <span key={index} className="badge badge-info me-2">{item}</span>)}
      </div>
      <div>
        <span className={`badge ${event.is_active ? 'badge-success' : 'badge-secondary'}`}>{event.is_active ? 'Active' : 'Inactive'}</span>
        {rows && <p className="small text-muted mt-1 mb-0">{rows.length} attendance records</p>}
      </div>
    </div>
    {error && <p className="alert alert-danger" role="alert">{error}</p>}
    {!rows && !error && <p role="status">Loading attendees…</p>}
    {rows && <>
      <div className="cabecs-form-grid mb-3">
        <AttendanceBreakdown title="By Department" counts={breakdown(rows, 'department', departments)} />
        <AttendanceBreakdown title="By Year Level" counts={breakdown(rows, 'yearLevel', years.slice(0, 4))} />
      </div>
      <div className="cabecs-filter-row mb-3">
        <label className="cabecs-filter-field">Department
          <select className="form-select" value={department} onChange={event => setDepartment(event.target.value)}>
            <option value="">All Departments</option>
            {[...new Set(rows.map(row => row.department).filter(Boolean))].sort().map(value => <option key={value}>{value}</option>)}
          </select>
        </label>
        <label className="cabecs-filter-field">Year level
          <select className="form-select" value={year} onChange={event => setYear(event.target.value)}>
            <option value="">All Year Levels</option>
            {[...new Set(rows.map(row => row.yearLevel).filter(Boolean))].sort().map(value => <option key={value}>{value}</option>)}
          </select>
        </label>
        <button className="btn btn-outline-secondary" type="button" onClick={() => { setDepartment(''); setYear(''); }}>Clear filters</button>
      </div>
      <div className="table-responsive cabecs-table-panel">
        <table className="table table-bordered" id="attendeesTable">
          <thead><tr>{['Name', 'Student ID', 'Email', 'Year level', 'Department', 'Course', 'Section', 'Gender', 'Check-in', 'Check-out', 'Status', 'Actions'].map(
            column => <th scope="col" key={column}>{column}</th>)}</tr></thead>
          <tbody>
            {shown?.map(row => <tr key={row.id}>
              <td>{row.studentName || 'Unknown'} {row.studentId == null && <span className="badge badge-secondary">Guest</span>}</td>
              <td>{row.studentNumber ?? row.studentId ?? '—'}</td><td>{row.email ?? '—'}</td>
              <td>{row.yearLevel || '—'}</td><td>{row.department || '—'}</td><td>{row.course || '—'}</td>
              <td>{row.section || '—'}</td><td>{row.gender ? label(row.gender) : '—'}</td>
              <td>{row.checkInTime ? dateText(row.checkInTime) : '—'}</td><td>{row.checkOutTime ? dateText(row.checkOutTime) : '—'}</td>
              <td><span className={`badge badge-${badges[row.status] ?? 'secondary'}`}>{label(row.status)}</span></td>
              <td><button className="btn btn-outline-danger btn-sm" type="button" disabled={pending} onClick={() => remove(row)}
                aria-label={`Delete attendance for ${row.studentName || 'student'}`}><i className="fas fa-trash" aria-hidden="true" /></button></td>
            </tr>)}
            {!shown?.length && <tr><td colSpan={12} className="text-center text-muted">{rows.length ? 'No matching attendees' : 'No attendees yet'}</td></tr>}
          </tbody>
        </table>
      </div>
    </>}
  </AdminDialog>;
}

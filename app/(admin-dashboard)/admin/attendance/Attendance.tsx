'use client';

import { useEffect, useState, useTransition } from 'react';
import { AdminDialog } from '@/admin-ui/dialog';
import { attendanceStudentKey, campusDate, dateText, downloadCsv, label, statuses } from '@/lib/client';
import type { AttendanceRecord } from '@/lib/data/attendance';
import { courseOptions, normalizeCourse, studentOption, years } from '@/lib/student-options';
import { saveAttendanceRecord } from './actions';

const defaults = { event: '', status: '', student: '', from: '', to: '', sort: 'latest' };
const timestampDate = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: 'Asia/Manila' });
const timestampTime = new Intl.DateTimeFormat('en', { timeStyle: 'short', timeZone: 'Asia/Manila' });
const sortChoices = {
  latest: 'Check-in time — newest first', oldest: 'Check-in time — oldest first', name_asc: 'Student name — A to Z',
  name_desc: 'Student name — Z to A', event_asc: 'Event — A to Z', event_desc: 'Event — Z to A', status: 'Status',
};

function sortRecords(rows: AttendanceRecord[], sort: string) {
  const time = (row: AttendanceRecord) => campusDate(row.checkInTime)?.getTime() ?? 0;
  const name = (a: AttendanceRecord, b: AttendanceRecord) => (a.studentName ?? '').localeCompare(b.studentName ?? '');
  const event = (a: AttendanceRecord, b: AttendanceRecord) => a.eventTitle.localeCompare(b.eventTitle);
  const rank = { present: 0, late: 1, absent: 2, left_early: 3 };
  const sorters = {
    latest: (a, b) => time(b) - time(a), oldest: (a, b) => time(a) - time(b),
    name_asc: name, name_desc: (a, b) => name(b, a), event_asc: event, event_desc: (a, b) => event(b, a),
    status: (a, b) => (rank[a.status] ?? 99) - (rank[b.status] ?? 99),
  };
  return rows.sort(sorters[sort] ?? sorters.latest);
}

function AttendanceStatus({ status }: { status: string }) {
  return <span className="attendance-status" data-status={status}>{label(status) || 'Unknown'}</span>;
}

function AttendanceTime({ value, empty }: { value: string | null; empty: string }) {
  const date = campusDate(value);
  if (!date || !Number.isFinite(date.getTime())) return <span className="attendance-muted">{empty}</span>;
  return <time className="attendance-time" dateTime={date.toISOString()}>
    <span>{timestampDate.format(date)}</span>
    <span>{timestampTime.format(date)}</span>
  </time>;
}

function RecordDialog({ record, editing, onClose, onSave }: {
  record: AttendanceRecord; editing: boolean; onClose: () => void; onSave: (record: AttendanceRecord) => void;
}) {
  const [error, setError] = useState('');
  const [pending, startTransition] = useTransition();

  async function save(form: FormData) {
    try {
      const result = await saveAttendanceRecord(record.id, form);
      if ('attendance' in result) onSave(result.attendance);
      else setError(result.error);
    } catch {
      setError('Unable to update attendance. Try again.');
    }
  }

  const studentInfo = [record.studentNumber, record.course, record.department, record.yearLevel, record.section && `Section ${record.section}`].filter(Boolean).join(' · ');
  return <AdminDialog id="attendanceRecordDialog" title={editing ? 'Edit attendance' : 'Attendance details'} onClose={onClose} footer={<>
    <button type="button" className="btn btn-secondary" onClick={onClose}>{editing ? 'Cancel' : 'Close'}</button>
    {editing && <button className="btn btn-primary" type="submit" form="editAttendanceRecord" disabled={pending}>
      {pending ? 'Saving…' : 'Save changes'}
    </button>}
  </>}>
    <form id="editAttendanceRecord" className="cabecs-form-stack" onSubmit={event => {
      event.preventDefault();
      if (!editing || pending) return;
      const form = new FormData(event.currentTarget);
      startTransition(() => save(form));
    }}>
      <section className="attendance-record-summary" aria-label="Student and event">
        <div className="attendance-record-identity">
          <div>
            <h3>{record.studentName || 'Unknown student'}</h3>
            {studentInfo && <p className="attendance-muted">{studentInfo}</p>}
            <p className="attendance-record-event">{record.eventTitle}</p>
          </div>
          {!editing && <AttendanceStatus status={record.status} />}
        </div>
        <dl className="attendance-record-times">
          <div><dt>Check-in</dt><dd><AttendanceTime value={record.checkInTime} empty="Not checked in" /></dd></div>
          <div><dt>Check-out</dt><dd><AttendanceTime value={record.checkOutTime} empty="Not checked out" /></dd></div>
        </dl>
      </section>
      {editing ? <>
        <div className="cabecs-form-grid">
          <label className="form-label attendance-record-field">Course
            <select name="course" className="form-select" defaultValue={normalizeCourse(record.course) ?? ''} disabled={pending}>
              <option value="">Select course</option>
              {courseOptions.map(option => <option key={option.value} value={option.value}>{option.text}</option>)}
            </select>
          </label>
          <label className="form-label attendance-record-field">Year level
            <select name="yearLevel" className="form-select" defaultValue={studentOption(record.yearLevel, years) ?? ''} disabled={pending}>
              <option value="">Select year level</option>
              {years.map(year => <option key={year}>{year}</option>)}
            </select>
          </label>
        </div>
        <label className="form-label attendance-record-field">Status
          <select name="status" className="form-select" defaultValue={record.status} disabled={pending}>
            {statuses.map(status => <option value={status} key={status}>{label(status)}</option>)}
          </select>
        </label>
        <label className="form-label attendance-record-field">Notes
          <textarea name="notes" className="form-control" rows={4} defaultValue={record.notes ?? ''} readOnly={pending} />
        </label>
      </> : <div className="attendance-record-notes">
        <h3>Notes</h3>
        <p className={record.notes ? undefined : 'attendance-muted'}>{record.notes || 'No notes added.'}</p>
      </div>}
      {error && <p role="alert" className="alert alert-danger mb-0">{error}</p>}
    </form>
  </AdminDialog>;
}

export function Attendance({ initialRecords, events }: { initialRecords: AttendanceRecord[]; events: { id: string; title: string }[] }) {
  const [records, setRecords] = useState(initialRecords);
  const [interactive, setInteractive] = useState(false);
  const [filters, setFilters] = useState(defaults);
  const [moreFilters, setMoreFilters] = useState(false);
  const [selected, setSelected] = useState<{ record: AttendanceRecord; editing: boolean } | null>(null);
  const [saved, setSaved] = useState(false);
  useEffect(() => { setInteractive(true); }, []);
  const students = [...new Map(records.map(record => [attendanceStudentKey(record),
    `${record.studentName || 'Unknown student'} · ${record.studentNumber ?? record.studentId ?? '—'}`])).entries()]
    .sort(([, a], [, b]) => a.localeCompare(b));
  const dates = [...new Set(records.map(row => row.checkInTime?.slice(0, 10)).filter(Boolean))].sort().reverse();
  const shown = sortRecords(records.filter(record => {
    const day = record.checkInTime?.slice(0, 10);
    return (!filters.event || record.eventId === filters.event) && (!filters.status || record.status === filters.status) &&
      (!filters.student || attendanceStudentKey(record) === filters.student) &&
      (!filters.from || (day && day >= filters.from)) && (!filters.to || (day && day <= filters.to));
  }), filters.sort);
  const active = [filters.student, filters.from, filters.to, filters.sort !== 'latest'].filter(Boolean).length;
  const filtered = active > 0 || Boolean(filters.event || filters.status);
  const results = filtered ? `${shown.length} of ${records.length} records` : `${shown.length} recent ${shown.length === 1 ? 'record' : 'records'}`;

  function filter(key: keyof typeof defaults, title: string, options: [string, string][]) {
    return <label className={`cabecs-filter-field attendance-filter-${key}`}><span>{title}</span>
      <select className="form-select" aria-label={title} value={filters[key]} disabled={!interactive}
        onChange={event => setFilters({ ...filters, [key]: event.target.value })}>
        {options.map(([value, name]) => <option value={value} key={value}>{name}</option>)}
      </select>
    </label>;
  }

  function exportAttendance() {
    const headers = Object.keys(records[0]);
    downloadCsv('attendance_data', headers, records.map(record => headers.map(key => record[key])));
  }

  return <div id="attendance" className="content-section attendance-page">
    <header className="cabecs-page-heading attendance-heading">
      <h1>Attendance Records</h1>
      <button type="button" className="btn btn-outline-secondary cabecs-export attendance-export" aria-label="Export CSV" title="Export all recent records"
        disabled={!interactive || !records.length} onClick={exportAttendance}>
        <i className="fas fa-download" aria-hidden="true" /><span>Export<span className="attendance-export-format"> CSV</span></span>
      </button>
    </header>
    {saved && <p className="alert alert-success" role="status">Attendance updated.</p>}
    <div className="attendance-filters" role="group" aria-label="Attendance filters">
      <div className="attendance-filter-bar">
        {filter('event', 'Event', [['', 'All Events'], ...events.map<[string, string]>(event => [event.id, event.title])])}
        {filter('status', 'Status', [['', 'All Statuses'], ...statuses.map<[string, string]>(status => [status, label(status)])])}
        <div className="attendance-filter-actions">
          <button className="btn btn-outline-secondary attendance-more" type="button" aria-expanded={moreFilters}
            aria-controls="attendanceAdvancedFilters" disabled={!interactive} onClick={() => setMoreFilters(open => !open)}>
            <i className="fas fa-sliders" aria-hidden="true" /> More filters
            {active > 0 && <span className="attendance-filter-count" aria-label={`${active} advanced settings active`}>{active}</span>}
          </button>
          {filtered && <button className="btn attendance-clear" type="button" disabled={!interactive}
            onClick={() => setFilters(defaults)}>Clear filters</button>}
        </div>
      </div>
      <div id="attendanceAdvancedFilters" className="attendance-advanced-filters" hidden={!moreFilters}>
        {filter('student', 'Student', [['', 'All students'], ...students])}
        {filter('from', 'Check-in date from', [['', 'Any date'], ...dates.map<[string, string]>(date => [date, dateText(date, false)])])}
        {filter('to', 'Check-in date to', [['', 'Any date'], ...dates.map<[string, string]>(date => [date, dateText(date, false)])])}
        {filter('sort', 'Sort by', Object.entries(sortChoices))}
      </div>
    </div>
    <p id="attendanceResults" className="attendance-results" role="status">{results}</p>
    <div className="cabecs-table-panel attendance-table-panel">
      <table className="table attendance-table" id="attendanceTable" role="table" aria-label="Attendance records" aria-describedby="attendanceResults">
        <thead role="rowgroup"><tr role="row">{['Student', 'Event', 'Check-in', 'Check-out', 'Status', 'Actions'].map(column =>
          <th scope="col" role="columnheader" key={column}>{column}</th>)}</tr></thead>
        <tbody id="attendanceTableBody" role="rowgroup">
          {shown.map(record => <tr key={record.id} role="row">
            <td className="attendance-student" role="cell">
              <strong>{record.studentName || 'Unknown student'}</strong>
              {(record.studentNumber || record.studentId == null) && <span className="attendance-student-meta">
                {record.studentNumber}{record.studentId == null && (record.studentNumber ? ' · Guest' : 'Guest')}
              </span>}
            </td>
            <td className="attendance-event" role="cell">{record.eventTitle}</td>
            <td className="attendance-check-in" role="cell">
              <span className="attendance-mobile-label" aria-hidden="true">Check-in</span>
              <AttendanceTime value={record.checkInTime} empty="Not checked in" />
            </td>
            <td className="attendance-check-out" role="cell">
              <span className="attendance-mobile-label" aria-hidden="true">Check-out</span>
              <AttendanceTime value={record.checkOutTime} empty="Not checked out" />
            </td>
            <td className="attendance-row-status" role="cell"><AttendanceStatus status={record.status} /></td>
            <td className="attendance-row-actions" role="cell"><div className="attendance-actions">
              <button type="button" className="btn btn-outline-secondary" aria-label="View attendance details" disabled={!interactive}
                onClick={() => setSelected({ record, editing: false })}><i className="fas fa-eye" aria-hidden="true" /> Details</button>
              <button type="button" className="btn btn-outline-primary" aria-label="Edit attendance" disabled={!interactive}
                onClick={() => { setSaved(false); setSelected({ record, editing: true }); }}><i className="fas fa-pen" aria-hidden="true" /> Edit</button>
            </div></td>
          </tr>)}
          {!shown.length && <tr className="attendance-empty" role="row"><td colSpan={6} role="cell">
            <i className="fas fa-clipboard-list" aria-hidden="true" />
            <strong>{records.length ? 'No records match these filters' : 'No attendance recorded yet'}</strong>
          </td></tr>}
        </tbody>
      </table>
    </div>
    {selected && <RecordDialog {...selected} onClose={() => setSelected(null)} onSave={record => {
      setRecords(rows => rows.map(old => old.id === record.id ? record : old));
      setSelected(null);
      setSaved(true);
    }} />}
  </div>;
}

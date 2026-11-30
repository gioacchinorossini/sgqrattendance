'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';
import { AttendanceBreakdown } from '@/admin-ui/breakdown';
import { dateText, downloadCsv, label } from '@/lib/client';
import type { analytics, monthlyEventCounts } from '@/lib/data/events';
import { EventDetailsDialog } from '../events/EventDetailsDialog';
import { reportChoices, reportDefaults } from './filters';

type Analytics = Awaited<ReturnType<typeof analytics>>;
type ReportEvent = Analytics['events'][number];
const defaultColumns = { present: true, late: true, absent: true };
const countColumns = ['present', 'late', 'absent'] as const;
const statusStyles = { active: 'success', completed: 'secondary', upcoming: 'info', inactive: 'secondary' };
const monthLabel = new Intl.DateTimeFormat('en', { month: 'short', timeZone: 'UTC' });

export function Reports({ data, months, filters }: {
  data: Analytics; months: Awaited<ReturnType<typeof monthlyEventCounts>>; filters: typeof reportDefaults;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [columns, setColumns] = useState(defaultColumns);
  const [detail, setDetail] = useState<ReportEvent | null>(null);
  const visibleColumns = countColumns.filter(column => columns[column]);
  const { summary, attendance_stats: totals, events } = data;

  useEffect(() => {
    try {
      const raw = JSON.parse(localStorage.getItem('analyticsColumnPrefs') ?? '{}');
      setColumns({ present: raw.present !== false, late: raw.late !== false, absent: raw.absent !== false });
    } catch { /* A private browsing session can disable storage. */ }
  }, []);

  function updateFilters(next: typeof filters) {
    startTransition(() => router.replace(`/admin/reports?${new URLSearchParams(next)}`));
  }

  function toggleColumn(column: keyof typeof columns, checked: boolean) {
    const next = { ...columns, [column]: checked };
    setColumns(next);
    try { localStorage.setItem('analyticsColumnPrefs', JSON.stringify(next)); } catch { /* Keep the session setting. */ }
  }

  function filter(name: keyof typeof filters, title: string) {
    return <label className="cabecs-filter-field"><span>{title}</span>
      <select className="form-select" aria-label={title} value={filters[name]} disabled={pending}
        onChange={event => updateFilters({ ...filters, [name]: event.target.value })}>
        {Object.entries(reportChoices[name]).map(([key, value]) => <option value={key} key={key}>{value}</option>)}
      </select>
    </label>;
  }

  function exportEvents(rows: ReportEvent[], name: string) {
    const headers = ['Event Title', 'Description', 'Start Time', 'End Time', 'Location', 'Status', 'Total Attendees',
      ...visibleColumns.map(label), 'Left Early', 'Attendance Rate (%)'];
    downloadCsv(name, headers, rows.map(row => [row.title, row.description, row.start_time, row.end_time, row.location,
      label(row.status), row.total_attendees, ...visibleColumns.map(column => row[`${column}_count`]), row.left_early_count, row.attendance_rate]));
  }

  return <div id="reports" className="content-section">
    <header className="cabecs-page-heading"><h1>Reports &amp; Analytics</h1></header>
    <div className="cabecs-form-grid mb-4">
      <AttendanceBreakdown title="Attendance by Status" counts={[
        ['Present', totals.total_present], ['Late', totals.total_late], ['Absent', totals.total_absent], ['Left early', totals.total_left_early],
      ]} />
      <AttendanceBreakdown title="Monthly Event Trends" counts={months.map(row => [monthLabel.format(new Date(`${row.month}-01T00:00:00Z`)), row.count])} />
    </div>
    <section className="mb-4">
      <header className="cabecs-table-heading mb-3">
        <h2 className="fs-5 m-0">Events Analytics</h2>
        <button className="btn btn-outline-secondary cabecs-export" type="button" disabled={!events.length}
          onClick={() => exportEvents(events, `events_analytics_${filters.date_filter}_${filters.status_filter}`)}>
          <i className="fas fa-download" aria-hidden="true" /> Export CSV
        </button>
      </header>
      <dl className="cabecs-report-metrics">
        <div><dt>Total events</dt><dd>{summary.total_events}</dd></div>
        <div><dt>Active events</dt><dd>{summary.active_events}</dd></div>
        <div><dt>Total attendees</dt><dd>{totals.total_records}</dd></div>
        <div><dt>Average attendance rate</dt><dd>{events.length ? Math.round(events.reduce((sum, row) => sum + row.attendance_rate, 0) / events.length) : 0}%</dd></div>
      </dl>
      <div className="cabecs-filters">
        <div className="cabecs-filter-row">
          {filter('date_filter', 'Date range')}
          {filter('status_filter', 'Status')}
          <button type="button" className="btn btn-sm btn-outline-secondary" disabled={pending} onClick={() => updateFilters(reportDefaults)}>Clear filters</button>
        </div>
        <details className="cabecs-more-filters">
          <summary>More filters</summary>
          <div className="cabecs-filter-row cabecs-filter-extra">
            {filter('sort_by', 'Sort by')}
            <fieldset className="cabecs-report-columns"><legend>Show columns</legend>
              {countColumns.map(column => <label key={column}>
                <input className="form-check-input" type="checkbox" checked={columns[column]} onChange={event => toggleColumn(column, event.target.checked)} /> {label(column)}
              </label>)}
            </fieldset>
          </div>
        </details>
      </div>
      <div className="table-responsive cabecs-table-panel" aria-busy={pending}>
        <table className="table table-bordered" id="eventsAnalyticsTable">
          <thead><tr>{['Event Title', 'Date & Time', 'Location', 'Status', 'Total Attendees', ...visibleColumns.map(label), 'Attendance Rate', 'Actions'].map(column =>
            <th scope="col" className={column === 'Actions' ? 'event-actions-column' : undefined} key={column}>{column}</th>)}</tr></thead>
          <tbody id="eventsAnalyticsTableBody">
            {events.map(event => <tr key={event.id}>
              <td><strong>{event.title}</strong>{event.description && <div className="small text-muted">{event.description}</div>}</td>
              <td><div>{dateText(event.start_time)}</div><small className="text-muted">to {dateText(event.end_time)}</small></td>
              <td>{event.location || '—'}</td><td><span className={`badge bg-${statusStyles[event.status]}`}>{label(event.status)}</span></td>
              <td>{event.total_attendees}</td>
              {visibleColumns.map(column => <td key={column}>{event[`${column}_count`]}</td>)}
              <td><strong>{event.attendance_rate}%</strong><div className="progress" style={{ height: 6 }} aria-hidden="true">
                <div className="progress-bar" style={{ width: `${event.attendance_rate}%` }} />
              </div></td>
              <td className="event-actions-column event-actions-cell"><div className="event-actions" role="group" aria-label="Report actions">
                <button type="button" className="btn event-action" aria-label="View event details" onClick={() => setDetail(event)}>
                  <i className="fas fa-eye" aria-hidden="true" />
                </button>
                <Link href={`/admin/events?edit=${event.id}`} prefetch={false} className="btn event-action" aria-label="Edit event">
                  <i className="fas fa-pen" aria-hidden="true" />
                </Link>
                <button type="button" className="btn event-action" aria-label="Export event report" onClick={() => exportEvents([event], `event_${event.id}`)}>
                  <i className="fas fa-download" aria-hidden="true" />
                </button>
              </div></td>
            </tr>)}
            {!events.length && <tr><td colSpan={7 + visibleColumns.length}>No events match these filters.</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
    <div className="d-flex gap-2 flex-wrap">
      <Link className="btn btn-outline-secondary" href="/admin/students">User reports</Link>
      <Link className="btn btn-outline-secondary" href="/admin/attendance">Attendance reports</Link>
    </div>
    {detail && <EventDetailsDialog event={detail} onClose={() => setDetail(null)} />}
  </div>;
}

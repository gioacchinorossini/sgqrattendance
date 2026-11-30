'use client';

import { useCallback, useEffect, useRef, useState, useTransition } from 'react';
import { ControllerRuntime } from '@/admin-ui/section-runtime';
import { dateText } from '@/lib/client';
import type { EventRecord } from '@/lib/data/events';
import { adminEventStatus, defaultEventFilters, filteredEvents, sortOptions, type EventFilterValues } from './event-filters';
import { EventModal } from './EventModal';
import { EventQrDialog } from './EventQrDialog';
import { EventDetailsDialog } from './EventDetailsDialog';
import { changeAttendanceAvailability, removeEvent } from './actions';

const statusLabels = { upcoming: 'Upcoming', ongoing: 'Ongoing', completed: 'Completed', inactive: 'Inactive' };
const statusBadges = { upcoming: 'info', ongoing: 'success', completed: 'secondary', inactive: 'secondary' };

function FilterSelect({ id, label, value, options, onChange, disabled }: {
  id: string;
  label: string;
  value: string;
  options: [string, string][];
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  return <label className="cabecs-filter-field">
    <span>{label}</span>
    <select className="form-select" id={id} value={value} disabled={disabled} onChange={event => onChange(event.target.value)}>
      {options.map(([key, text]) => <option key={key} value={key}>{text}</option>)}
    </select>
  </label>;
}

function options(values: (string | null)[], all: string): [string, string][] {
  const distinct = [...new Set(values.map(value => value?.trim() ?? '').filter(Boolean))];
  return [['', all], ...distinct.sort((a, b) => a.localeCompare(b)).map<[string, string]>(value => [value, value])];
}

function EventButton({ label, title, icon, onClick, variant = '', modal = false, disabled = false }: {
  label: string; title: string; icon: string; onClick: () => void; variant?: string; modal?: boolean; disabled?: boolean;
}) {
  return <button type="button" className={`btn event-action ${variant}`} aria-label={title} title={title}
    data-bs-toggle={modal ? 'modal' : undefined} data-bs-target={modal ? '#createEventModal' : undefined}
    onClick={onClick} disabled={disabled}>
    <i className={`fas ${icon}`} aria-hidden="true" /><span className="event-action-label">{label}</span>
  </button>;
}

export function Events({ initialEvents, initialTime, initialLocations, initialOrganizers, editId }: {
  initialEvents: EventRecord[];
  initialTime: number;
  initialLocations: string[];
  initialOrganizers: string[];
  editId?: string;
}) {
  const [events, setEvents] = useState(initialEvents);
  const [ready, setReady] = useState(false);
  const [filters, setFilters] = useState(defaultEventFilters);
  const [now, setNow] = useState(initialTime);
  const [locationOptions, setLocationOptions] = useState(initialLocations);
  const [organizerOptions, setOrganizerOptions] = useState(initialOrganizers);
  const [editor, setEditor] = useState<{ version: number; event: EventRecord | null }>({ version: 0, event: null });
  const [overlay, setOverlay] = useState<{ kind: 'qr' | 'details'; event: EventRecord } | null>(null);
  const [notice, setNotice] = useState<{ message: string; error?: boolean } | null>(null);
  const [deleting, startDelete] = useTransition();
  const [changingAttendance, startAttendanceChange] = useTransition();
  const requestedEdit = useRef<string>(undefined);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const load = useCallback(async () => {
    const { EventReferenceRuntime } = await import('./reference-runtime');
    return new EventReferenceRuntime(setLocationOptions, setOrganizerOptions, () => setReady(true));
  }, []);

  function openEditor(event: EventRecord | null) {
    setEditor(current => ({ version: current.version + 1, event }));
  }

  useEffect(() => {
    if (!ready || !editId || requestedEdit.current === editId) return;
    const event = events.find(row => row.id === editId);
    if (!event) return;
    requestedEdit.current = editId;
    openEditor(event);
    const modal = document.getElementById('createEventModal');
    if (modal) void import('bootstrap').then(({ Modal }) => { if (modal.isConnected) Modal.getOrCreateInstance(modal).show(); });
  }, [editId, events, ready]);

  const onSaved = useCallback((event: EventRecord) => {
    setEvents(rows => rows.some(row => row.id === event.id)
      ? rows.map(row => row.id === event.id ? event : row)
      : [event, ...rows]);
    const modal = document.getElementById('createEventModal');
    if (modal) void import('bootstrap').then(({ Modal }) => Modal.getInstance(modal)?.hide());
    setNotice({ message: 'Event saved.' });
  }, []);

  function toggleAttendance(event: EventRecord) {
    startAttendanceChange(async () => {
      try {
        const { event: updated, error } = await changeAttendanceAvailability(event.id, !event.attendance_is_open);
        if (!updated) {
          setNotice({ message: error, error: true });
          return;
        }
        setEvents(rows => rows.map(row => row.id === updated.id ? updated : row));
        setNotice({ message: updated.attendance_is_open ? 'Attendance opened.' : 'Attendance closed.' });
      } catch {
        setNotice({ message: 'Unable to update attendance availability. Try again.', error: true });
      }
    });
  }

  function deleteRow(event: EventRecord) {
    if (!window.confirm(`Delete ${event.title}?`)) return;
    startDelete(async () => {
      try {
        const result = await removeEvent(event.id);
        if (result.error) setNotice({ message: result.error, error: true });
        else {
          setEvents(rows => rows.filter(row => row.id !== event.id));
          setNotice({ message: 'Event deleted.' });
        }
      } catch {
        setNotice({ message: 'Unable to delete the event. Try again.', error: true });
      }
    });
  }

  function updateFilter<K extends keyof EventFilterValues>(key: K, value: EventFilterValues[K]) {
    setFilters(current => ({ ...current, [key]: value }));
  }

  const locations = options(events.map(event => event.location), 'All Locations');
  const organizers = options(events.map(event => event.organizer), 'All Organizers');
  const startDates = [...new Set(events.map(event => event.start_time.slice(0, 10)))].sort().reverse();
  const dates: [string, string][] = [['', 'Any date'], ...startDates.map<[string, string]>(value => [value, dateText(value, false)])];
  const liveFilter = (value: string, entries: [string, string][]) => entries.some(([key]) => key === value) ? value : '';
  const current = {
    ...filters,
    location: liveFilter(filters.location, locations),
    organizer: liveFilter(filters.organizer, organizers),
    fromDate: liveFilter(filters.fromDate, dates),
    toDate: liveFilter(filters.toDate, dates),
  };
  const active = [current.location, current.organizer, current.fromDate, current.toDate, current.sort !== 'latest'].filter(Boolean).length;
  const shown = filteredEvents(events, current, now);

  return <div id="events" className="content-section">
    <header className="cabecs-page-heading">
      <h1>Events</h1>
      <button className="btn btn-primary" type="button" disabled={!ready} data-bs-toggle="modal" data-bs-target="#createEventModal" onClick={() => openEditor(null)}>
        <i className="fas fa-plus" aria-hidden="true" /> Create Event
      </button>
    </header>
    {notice && <div className={`alert alert-${notice.error ? 'danger' : 'success'} alert-dismissible`} role={notice.error ? 'alert' : 'status'}>
      {notice.message}<button className="btn-close" type="button" aria-label="Dismiss message" onClick={() => setNotice(null)} />
    </div>}
    <div className="cabecs-filters">
      <div className="cabecs-filter-row">
        <FilterSelect id="eventsStatusFilter" label="Status" value={current.status} disabled={!ready}
          options={ [['', 'All Statuses'], ...Object.entries(statusLabels)] } onChange={value => updateFilter('status', value)} />
        <div className="cabecs-filter-actions"><button className="btn btn-sm btn-outline-secondary" type="button"
          disabled={!ready} onClick={() => setFilters(defaultEventFilters)}>Clear filters</button></div>
      </div>
      <details className="cabecs-more-filters">
        <summary>More filters {active > 0 && <span className="cabecs-active-filters">{active} active</span>}</summary>
        <div className="cabecs-filter-row cabecs-filter-extra">
          <FilterSelect id="eventsLocationFilter" label="Location" value={current.location} options={locations} disabled={!ready} onChange={value => updateFilter('location', value)} />
          <FilterSelect id="eventsOrganizerFilter" label="Organizer" value={current.organizer} options={organizers} disabled={!ready} onChange={value => updateFilter('organizer', value)} />
          <FilterSelect id="eventsFromDate" label="Start date from" value={current.fromDate} options={dates} disabled={!ready} onChange={value => updateFilter('fromDate', value)} />
          <FilterSelect id="eventsToDate" label="Start date to" value={current.toDate} options={dates} disabled={!ready} onChange={value => updateFilter('toDate', value)} />
          <FilterSelect id="eventsSortBy" label="Sort by" value={current.sort} options={Object.entries(sortOptions)} disabled={!ready}
            onChange={value => updateFilter('sort', value as EventFilterValues['sort'])} />
        </div>
      </details>
    </div>
    <div className="table-responsive cabecs-table-panel">
      <table className="table table-bordered" id="eventsTable">
        <thead><tr>
          <th scope="col">Title</th><th scope="col">Date &amp; Time</th><th scope="col">Location</th><th scope="col">Status</th>
          <th scope="col" className="event-actions-column">Actions</th>
        </tr></thead>
        <tbody id="eventsTableBody">
          {shown.map(event => {
            const status = adminEventStatus(event, now);
            const qr = event.attendance_mode === 'event_qr';
            const canChangeAttendance = status === 'upcoming' || status === 'ongoing';
            return <tr key={event.id}>
              <td>
                <div>{event.title}</div>
                <small className="text-muted">{qr ? 'Students scan event QR' : 'Staff scan student QR'}{qr && !event.require_sign_in ? ' · No sign-in required' : ''}</small>
                <div className="d-flex flex-wrap gap-1">
                  {event.target_department && <span className="badge badge-warning" title="Department restricted">{event.target_department}</span>}
                  {event.target_course && <span className="badge badge-danger" title="Course restricted">{event.target_course}</span>}
                  {event.target_year_level && <span className="badge badge-info" title="Year level restricted">{event.target_year_level}</span>}
                </div>
              </td>
              <td><div>{dateText(event.start_time)}</div><small className="text-muted">to {dateText(event.end_time)}</small></td>
              <td>{event.location || 'N/A'}</td>
              <td>
                <span className={'badge badge-' + statusBadges[status]}>{statusLabels[status]}</span>
                <small className="d-block text-muted">Attendance {canChangeAttendance && event.attendance_is_open ? 'open' : 'closed'}</small>
              </td>
              <td className="event-actions-column event-actions-cell">
                <div className="event-actions" role="group" aria-label="Event actions">
                  <EventButton label="View QR" title="View QR" icon="fa-qrcode" variant="event-action-qr"
                    onClick={() => setOverlay({ kind: 'qr', event })} />
                  {canChangeAttendance && <EventButton
                    label={event.attendance_is_open ? 'Close' : 'Open'}
                    title={event.attendance_is_open ? 'Close attendance' : 'Open attendance'}
                    icon={event.attendance_is_open ? 'fa-lock' : 'fa-unlock'}
                    onClick={() => toggleAttendance(event)} disabled={!ready || changingAttendance} />}
                  <EventButton label="Details" title="View event details" icon="fa-eye" onClick={() => setOverlay({ kind: 'details', event })} disabled={!ready} />
                  <EventButton label="Edit" title="Edit event" icon="fa-pen" modal onClick={() => openEditor(event)} disabled={!ready} />
                  <EventButton label="Delete" title="Delete event" icon="fa-trash" variant="event-action-delete" onClick={() => deleteRow(event)} disabled={!ready || deleting} />
                </div>
              </td>
            </tr>;
          })}
          {shown.length === 0 && <tr><td colSpan={5} className="text-center text-muted">No events found</td></tr>}
        </tbody>
      </table>
    </div>
    <EventModal locations={locationOptions} organizers={organizerOptions} event={editor.event} version={editor.version} onSaved={onSaved} />
    {overlay?.kind === 'qr' && <EventQrDialog event={overlay.event} now={now} onClose={() => setOverlay(null)} />}
    {overlay?.kind === 'details' && <EventDetailsDialog event={overlay.event} onClose={() => setOverlay(null)} />}
    <ControllerRuntime load={load} />
  </div>;
}

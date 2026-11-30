'use client';

import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { dateText } from '@/lib/client';
import type { SurveyRow } from '@/lib/data/surveys';
import { removeSurvey } from './actions';
import { SurveyDetails, SurveyModal } from './SurveyModal';

export function Surveys({ events, selected, rows }: { events: { id: string; title: string }[]; selected: string; rows: SurveyRow[] }) {
  const [creating, setCreating] = useState(false);
  const [detail, setDetail] = useState<SurveyRow | null>(null);
  const [error, setError] = useState('');
  const [interactive, setInteractive] = useState(false);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  useEffect(() => { setInteractive(true); }, []);

  function select(eventId: string) {
    startTransition(() => router.replace(`/admin/surveys?${new URLSearchParams({ event: eventId })}`));
  }

  function remove(row: SurveyRow) {
    if (!window.confirm(`Delete ${row.title} and its responses?`)) return;
    setError('');
    startTransition(async () => {
      try {
        const result = await removeSurvey(row.id);
        if (result.error) setError(result.error);
      } catch { setError('Unable to delete the survey. Try again.'); }
    });
  }

  return <div id="surveys" className="content-section">
    <header className="cabecs-page-heading">
      <h1>Surveys</h1>
      <button className="btn btn-primary" type="button" disabled={!interactive || pending || !events.length} onClick={() => setCreating(true)}>
        <i className="fas fa-plus" aria-hidden="true" /> Create Survey
      </button>
    </header>
    <div className="cabecs-filters cabecs-filter-row">
      <label className="cabecs-filter-field"><span>Event</span>
        <select className="form-select" aria-label="Event" value={selected} disabled={!interactive || pending || !events.length}
          onChange={event => select(event.target.value)}>
          {!events.length && <option value="">No events</option>}
          {events.map(event => <option key={event.id} value={event.id}>{event.title}</option>)}
        </select>
      </label>
      <button type="button" className="btn btn-outline-secondary btn-sm" disabled={!interactive || pending || !events.length}
        onClick={() => startTransition(() => router.refresh())}>Refresh</button>
    </div>
    {error && <p className="alert alert-danger" role="alert">{error}</p>}
    <div className="table-responsive cabecs-table-panel" aria-busy={pending}>
      <table className="table table-bordered">
        <thead><tr>{['Title', 'Description', 'Status', 'Created', 'Actions'].map(column => <th key={column} scope="col">{column}</th>)}</tr></thead>
        <tbody id="surveysTableBody">
          {rows.map(row => <tr key={row.id}>
            <td>{row.title}</td><td>{row.description}</td>
            <td><span className={`badge badge-${row.is_active ? 'success' : 'secondary'}`}>{row.is_active ? 'Active' : 'Inactive'}</span></td>
            <td>{dateText(row.created_at)}</td>
            <td><div className="btn-group btn-group-sm">
              <button type="button" className="btn btn-outline-secondary" aria-label="View survey details" disabled={!interactive}
                onClick={() => setDetail(row)}>
                <i className="fas fa-eye" aria-hidden="true" />
              </button>
              <button type="button" className="btn btn-outline-danger" aria-label="Delete survey" disabled={!interactive || pending} onClick={() => remove(row)}>
                <i className="fas fa-trash" aria-hidden="true" />
              </button>
            </div></td>
          </tr>)}
          {!rows.length && <tr><td colSpan={5}>{events.length ? 'No surveys for this event' : 'Create an event to add a survey.'}</td></tr>}
        </tbody>
      </table>
    </div>
    {creating && <SurveyModal events={events} selection={selected} onClose={() => setCreating(false)} onSaved={row => {
      setCreating(false);
      if (row.event_id !== selected) select(row.event_id);
    }} />}
    {detail && <SurveyDetails row={detail} onClose={() => setDetail(null)} />}
  </div>;
}

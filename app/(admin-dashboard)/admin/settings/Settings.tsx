'use client';

import { useActionState, useState, useTransition } from 'react';
import { dateText, label } from '@/lib/client';
import { AttendanceBackgroundSettings } from './AttendanceBackgroundSettings';
import { saveAttendanceSettings, updateAdminPassword, type AttendanceSettings } from './actions';

const defaults: AttendanceSettings = { enabled: false, minutes: '15', frequency: 'realtime' };

function ChangePassword() {
  const [error, submit, pending] = useActionState(updateAdminPassword, '');

  return <section className="card cabecs-home-card mt-3">
    <h2 className="card-header">Change password</h2>
    <form action={submit} className="card-body cabecs-form-stack">
      <label className="form-label mb-0">Current password
        <input className="form-control" name="currentPassword" type="password" autoComplete="current-password"
          required maxLength={1024} disabled={pending} />
      </label>
      <div className="cabecs-form-grid">
        <label className="form-label">New password
          <input className="form-control" name="newPassword" type="password" autoComplete="new-password"
            required minLength={15} maxLength={72} aria-describedby="adminPasswordHint" disabled={pending} />
        </label>
        <label className="form-label">Confirm new password
          <input className="form-control" name="confirmPassword" type="password" autoComplete="new-password"
            required minLength={15} maxLength={72} disabled={pending} />
        </label>
      </div>
      <p id="adminPasswordHint" className="text-muted small mb-0">Use at least 15 characters. Changing your password signs you out on all devices.</p>
      {error && <p className="alert alert-danger mb-0" role="alert">{error}</p>}
      <div><button type="submit" className="btn btn-primary" disabled={pending}>
        {pending ? 'Changing password…' : 'Change password'}
      </button></div>
    </form>
  </section>;
}

export function Settings({ initial, todayEvents, systemStatus, lastUpdated, backgroundUrl }: {
  initial: AttendanceSettings; todayEvents: number; systemStatus: string; lastUpdated: string; backgroundUrl: string;
}) {
  const [draft, setDraft] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [updated, setUpdated] = useState(lastUpdated);
  const [feedback, setFeedback] = useState<{ text: string; error?: boolean } | null>(null);
  const [pending, startTransition] = useTransition();
  const changed = draft.enabled !== saved.enabled || draft.minutes !== saved.minutes || draft.frequency !== saved.frequency;

  function save(values: AttendanceSettings, emergency = false) {
    setFeedback(null);
    startTransition(async () => {
      try {
        const result = await saveAttendanceSettings(values);
        if (result.error) {
          setFeedback({ text: result.error, error: true });
          return;
        }
        const normalized = { ...values, minutes: String(Number(values.minutes)) };
        setSaved(normalized);
        setDraft(current => emergency ? { ...current, enabled: false } : normalized);
        setUpdated(result.savedAt);
        setFeedback({ text: emergency ? 'Auto status detection disabled.' : 'Settings saved.' });
      } catch {
        setFeedback({ text: 'Unable to save the settings. Try again.', error: true });
      }
    });
  }

  return <div id="settings" className="content-section">
    <header className="cabecs-page-heading"><h1>System Settings</h1></header>
    {feedback && <p className={`alert alert-${feedback.error ? 'danger' : 'info'}`} role={feedback.error ? 'alert' : 'status'}>{feedback.text}</p>}
    <div className="row g-3">
      <div className="col-lg-8">
        <section className="card cabecs-home-card">
          <h2 className="card-header">Attendance Settings</h2>
          <form className="card-body cabecs-form-stack" onSubmit={event => { event.preventDefault(); save(draft); }}>
            <label className="form-check form-switch">
              <input type="checkbox" className="form-check-input" checked={draft.enabled} disabled={pending}
                onChange={event => setDraft({ ...draft, enabled: event.target.checked })} />
              <span className="form-check-label">Enable Auto Status Detection</span>
            </label>
            <p className="text-muted mb-0">Detect early departures for all events and late arrivals for staff-scanned events without a recorded opening time.</p>
            <div className="cabecs-form-grid">
              <label className="form-label">Late Arrival Grace Period (minutes)
                <input className="form-control" type="number" min="0" max="120" required value={draft.minutes}
                  disabled={pending} onChange={event => setDraft({ ...draft, minutes: event.target.value })} />
                <small className="d-block text-muted mt-1">For staff scanning, the grace period starts when you first open attendance.</small>
              </label>
              <label className="form-label">Status Update Frequency
                <select className="form-select" value={draft.frequency} disabled={pending || !draft.enabled}
                  onChange={event => setDraft({ ...draft, frequency: event.target.value })}>
                  <option value="realtime">Real-time (immediate)</option>
                  <option value="batch">Batch (every 5 minutes)</option>
                  <option value="manual">Manual (admin approval)</option>
                </select>
              </label>
            </div>
            <div className="d-flex flex-wrap gap-2">
              <button type="submit" className="btn btn-primary" disabled={pending || !changed}>{pending ? 'Saving…' : 'Save Settings'}</button>
              <button type="button" className="btn btn-outline-secondary" disabled={pending} onClick={() => {
                if (!window.confirm('Restore the default settings in this form?')) return;
                setDraft(defaults);
                setFeedback({ text: 'Defaults restored. Save Settings to apply them.' });
              }}>Reset to Default</button>
            </div>
          </form>
        </section>
        <AttendanceBackgroundSettings initialUrl={backgroundUrl} />
        <ChangePassword />
      </div>
      <div className="col-lg-4">
        <section className="card cabecs-home-card">
          <h2 className="card-header">Current Status</h2>
          <dl className="card-body mb-0">
            <dt>System Status</dt><dd>{label(systemStatus)}</dd>
            <dt>Auto Detection</dt><dd>{saved.enabled ? 'Enabled' : 'Disabled'}</dd>
            <dt>Last Updated</dt><dd>{updated ? dateText(updated) : 'Never'}</dd>
            <dt>Total Events Today</dt><dd className="mb-0">{todayEvents}</dd>
          </dl>
        </section>
        <section className="card cabecs-home-card mt-3">
          <h2 className="card-header">Quick Actions</h2>
          <div className="card-body d-grid gap-2">
            <button type="button" className="btn btn-outline-secondary" disabled={pending} onClick={() => {
              const grace = Number(draft.minutes);
              setFeedback({ text: !draft.enabled ? 'Automatic detection is disabled.' :
                Number.isInteger(grace) && draft.minutes !== '' && grace >= 0 && grace <= 120
                  ? `A staff-scanned check-in ${grace + 1} minutes after the grace period starts would be marked late.` : 'Enter a grace period between 0 and 120 minutes.' });
            }}>Test Detection</button>
            <button type="button" className="btn btn-outline-danger" disabled={pending || !saved.enabled} onClick={() => {
              if (window.confirm('Disable automatic attendance status detection now?')) save({ ...saved, enabled: false }, true);
            }}>Emergency Disable</button>
          </div>
        </section>
      </div>
    </div>
  </div>;
}

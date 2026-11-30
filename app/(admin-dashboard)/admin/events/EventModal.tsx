import { startTransition, useActionState, useEffect, useState } from 'react';
import type { EventRecord } from '@/lib/data/events';
import { courseOptions, departments, normalizeCourse, normalizeDepartment, studentOption, years } from '@/lib/student-options';
import { adminEventStatus } from './event-filters';
import { submitEvent, type EventSaveResult } from './actions';
import { EventReferencePicker } from './EventReferencePicker';

type EventFormProps = {
  locations: string[];
  organizers: string[];
  event: EventRecord | null;
  onSaved: (event: EventRecord) => void;
};

const campusInput = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Manila', dateStyle: 'short', timeStyle: 'short',
});

function EventForm({ locations, organizers, event, onSaved }: EventFormProps) {
  const [result, submit, pending] = useActionState<EventSaveResult, FormData>(submitEvent.bind(null, event?.id ?? null), null);
  const [mode, setMode] = useState(event?.attendance_mode ?? 'staff_scan');
  const [start, setStart] = useState(event?.start_time.slice(0, 16).replace(' ', 'T') ?? '');
  const [end, setEnd] = useState(event?.end_time.slice(0, 16).replace(' ', 'T') ?? '');
  const formId = event ? 'editEventForm' : 'createEventForm';
  const listedYear = studentOption(event?.target_year_level, years);
  const savedUnlistedYear = listedYear ? null : event?.target_year_level;
  useEffect(() => {
    if (result?.event) onSaved(result.event);
  }, [result, onSaved]);

  function adjustSchedule(status: string) {
    const now = Date.now();
    const startOffset = { upcoming: 60, ongoing: -15, completed: -90 }[status];
    const endOffset = { upcoming: 120, ongoing: 60, completed: -30 }[status];
    setStart(campusInput.format(now + startOffset * 60_000).replace(' ', 'T'));
    setEnd(campusInput.format(now + endOffset * 60_000).replace(' ', 'T'));
  }

  return (
        <form className="modal-content" id={formId} action={submit} onSubmit={event => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          startTransition(() => submit(form));
        }}>
          <div className="modal-header">
            <h2 className="modal-title" id="createEventTitle">{event ? 'Edit Event' : 'Create Event'}</h2>
            <button type="button" className="btn-close" data-bs-dismiss="modal" aria-label="Close" />
          </div>
          <div className="modal-body cabecs-form-stack">
            <fieldset className="cabecs-form-section">
              <legend>Event details</legend>
              <div className="cabecs-form-grid">
                <label className="form-label cabecs-form-wide">
                  Event title *
                  <input className="form-control" name="title" required maxLength={200} defaultValue={event?.title} />
                </label>
                <EventReferencePicker name="location" label="Location" options={locations} addModalId="createLocationModal" initialValue={event?.location ?? ''} />
                <EventReferencePicker name="organizer" label="Organizer" options={organizers} addModalId="createOrganizerModal" initialValue={event?.organizer ?? ''} />
                <label className="form-label cabecs-form-wide">
                  Description
                  <textarea className="form-control" name="description" rows={3} defaultValue={event?.description ?? ''} />
                </label>
              </div>
            </fieldset>
            <fieldset className="cabecs-form-section">
              <legend>Schedule</legend>
              <div className="cabecs-form-grid">
                <label className="form-label">
                  Starts *
                  <input type="datetime-local" className="form-control" name="start_time" required value={start} onChange={event => setStart(event.target.value)} />
                </label>
                <label className="form-label">
                  Ends *
                  <input type="datetime-local" className="form-control" name="end_time" required value={end} onChange={event => setEnd(event.target.value)} />
                </label>
                {event && <>
                  <label className="form-label">Status
                    <select className="form-select" defaultValue={event.is_active ? adminEventStatus(event, Date.now()) : ''}
                      onChange={event => adjustSchedule(event.target.value)}>
                      <option value="" disabled>Choose status</option>
                      <option value="upcoming">Upcoming</option>
                      <option value="ongoing">Ongoing</option>
                      <option value="completed">Completed</option>
                    </select>
                    <small className="form-text">Changing status adjusts the start and end times.</small>
                  </label>
                  <label className="form-check align-self-end mb-2">
                    <input className="form-check-input" type="checkbox" name="is_active" defaultChecked={event.is_active} />
                    Event enabled
                  </label>
                </>}
              </div>
            </fieldset>
            <fieldset className="cabecs-form-section">
              <legend>Attendance</legend>
              <div className="cabecs-form-grid">
                <label className="form-label">
                  Attendance mode
                  <select className="form-select" name="attendance_mode" value={mode}
                    onChange={event => setMode(event.target.value as EventRecord['attendance_mode'])}>
                    <option value="staff_scan">Staff scan student QR codes</option>
                    <option value="event_qr">Students scan the event QR code</option>
                  </select>
                </label>
                <label className="form-label" hidden={mode !== 'event_qr'}>
                  Student sign-in
                  <select className="form-select" name="require_sign_in" defaultValue={String(event?.require_sign_in ?? true)}>
                    <option value="true">Require sign-in</option>
                    <option value="false">Allow attendance without signing in</option>
                  </select>
                </label>
              </div>
            </fieldset>
            <fieldset className="cabecs-form-section">
              <legend>Audience</legend>
              <div className="cabecs-form-grid">
                <label className="form-label">
                  Department
                  <select className="form-select" name="target_department" defaultValue={normalizeDepartment(event?.target_department) ?? ''}>
                    <option value="">All Departments</option>
                    {[...new Set([...departments, normalizeDepartment(event?.target_department)].filter(Boolean))].map(value => <option key={value}>{value}</option>)}
                  </select>
                </label>
                <label className="form-label">
                  Year level
                  <select className="form-select" name="target_year_level" defaultValue={listedYear ?? savedUnlistedYear ?? ''}>
                    {savedUnlistedYear && <option value={savedUnlistedYear}>Keep current year restriction</option>}
                    <option value="">All Year Levels</option>
                    {years.map(year => <option key={year}>{year}</option>)}
                  </select>
                </label>
                <label className="form-label cabecs-form-wide">
                  Course
                  <select className="form-select" name="target_course" defaultValue={normalizeCourse(event?.target_course) ?? event?.target_course ?? ''}>
                    <option value="">All Courses</option>
                    {courseOptions.map(option => <option key={option.value} value={option.value}>{option.text}</option>)}
                    {event?.target_course && !normalizeCourse(event.target_course) && <option>{event.target_course}</option>}
                  </select>
                </label>
              </div>
            </fieldset>
            {result?.error && <p className="alert alert-danger mb-0" role="alert">{result.error}</p>}
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" data-bs-dismiss="modal">Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={pending}>
              {pending ? 'Saving…' : event ? 'Update Event' : 'Create Event'}
            </button>
          </div>
        </form>
  );
}

export function EventModal({ version, ...props }: EventFormProps & { version: number }) {
  return <div className="modal fade" id="createEventModal" tabIndex={-1} aria-labelledby="createEventTitle">
    <div className="modal-dialog modal-lg"><EventForm key={version} {...props} /></div>
  </div>;
}

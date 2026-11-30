import { startTransition, useActionState, useEffect, useState } from 'react';
import type { EventRecord } from '@/lib/data/events';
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
                  <select className="form-select" name="target_department" defaultValue={event?.target_department ?? ''}>
                    <option value={""}>{"All Departments"}</option>
                    <option value={"BED"}>{"BED"}</option>
                    <option value={"CASE"}>{"CASE"}</option>
                    <option value={"CABECS"}>{"CABECS"}</option>
                    <option value={"COE"}>{"COE"}</option>
                    <option value={"CHAP"}>{"CHAP"}</option>
                  </select>
                </label>
                <label className="form-label">
                  Year level
                  <select className="form-select" name="target_year_level" defaultValue={event?.target_year_level ?? ''}>
                    <option value={""}>{"All Year Levels"}</option>
                    <option value={"1st Year"}>{"1st Year"}</option>
                    <option value={"2nd Year"}>{"2nd Year"}</option>
                    <option value={"3rd Year"}>{"3rd Year"}</option>
                    <option value={"4th Year"}>{"4th Year"}</option>
                    <option value={"5th Year"}>{"5th Year"}</option>
                    <option value={"Graduate"}>{"Graduate"}</option>
                  </select>
                </label>
                <label className="form-label cabecs-form-wide">
                  Course
                  <select className="form-select" name="target_course" defaultValue={event?.target_course ?? ''}>
                    <option value={""}>{"All Courses"}</option>
                    <option value={"BSA"}>{"BSA - Bachelor of Science in Accountancy"}</option>
                    <option value={"BSAIS"}>{"BSAIS - Bachelor of Science in Accounting Information System"}</option>
                    <option value={"BSBA-MM"}>{"BSBA-MM - Bachelor of Science in Business Administration – Marketing Management"}</option>
                    <option value={"BSIT"}>{"BSIT - Bachelor of Science in Information Technology"}</option>
                    <option value={"BSTMG"}>{"BSTMG - Bachelor of Science in Tourism Management"}</option>
                    <option value={"BSHM"}>{"BSHM - Bachelor of Science in Hospitality Management"}</option>
                    <option value={"BSPsych"}>{"BSPsych - Bachelor of Science in Psychology"}</option>
                    <option value={"BEEd"}>{"BEEd - Bachelor of Elementary Education (General Education)"}</option>
                    <option value={"BSEd"}>{"BSEd - Bachelor of Secondary Education (English, Math, Filipino)"}</option>
                    <option value={"BCAEd"}>{"BCAEd - Bachelor of Culture and Arts Education"}</option>
                    <option value={"BPEd"}>{"BPEd - Bachelor of Physical Education"}</option>
                    <option value={"TCP"}>{"TCP - Teacher Certificate Program"}</option>
                    <option value={"BSCE"}>{"BSCE - Bachelor of Science in Civil Engineering"}</option>
                    <option value={"BSCHE"}>{"BSCHE - Bachelor of Science in Chemical Engineering"}</option>
                    <option value={"BSME"}>{"BSME - Bachelor of Science in Mechanical Engineering"}</option>
                    <option value={"BSN"}>{"BSN - Bachelor of Science in Nursing"}</option>
                    <option value={"BSMT"}>{"BSMT - Bachelor of Science in Medical Technology"}</option>
                    <option value={"BSP"}>{"BSP - Bachelor of Science in Pharmacy"}</option>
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

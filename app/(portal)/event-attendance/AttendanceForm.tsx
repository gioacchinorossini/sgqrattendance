'use client';

import Link from 'next/link';
import { startTransition, useActionState, useEffect, useRef, useState, type FormEvent } from 'react';
import { Dialog, Field, Notice } from '@/components/common';
import { campusDate, dateText } from '@/lib/client';
import type { EventVenue } from '@/lib/data/event-venue';
import { courseOptions, departmentForCourse, years } from '@/lib/student-options';
import { submitEventAttendance } from './actions';
import { AttendanceCoursePicker, DepartmentLogo } from './AttendanceCoursePicker';
import { AttendanceVenueMap, type AttendancePosition } from './AttendanceVenueMap';

const fields = {
  studentId: { name: 'studentId', label: 'Student ID Number', maxLength: 50, placeholder: '00-0000-000' },
  name: { name: 'name', label: 'Full Name', maxLength: 100, placeholder: 'Juan Dela Cruz', autoComplete: 'name' },
  course: { name: 'course', label: 'Course', options: courseOptions },
  section: { name: 'section', label: 'Section', maxLength: 1, placeholder: 'e.g. A' },
  yearLevel: { name: 'yearLevel', label: 'Year level', options: years },
} as const;

type FieldName = keyof typeof fields;
const detailPickers = ['yearLevel', 'section'] as const;
type DetailPicker = 'course' | (typeof detailPickers)[number];
const pickerPrompts = { course: 'Select course', yearLevel: 'Select year level', section: 'Enter section' };

type DefaultValues = Partial<Record<Exclude<FieldName, 'section'>, string>>;

function initialsOf(name: string, fallback: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return fallback;
}

function statusLabel(status: string) {
  if (status === 'left_early') return 'Left Early';
  if (status === 'late') return 'Late';
  return 'Present';
}

function StudentSummary({ name, studentId, course, section, yearLevel, department, status }: Record<FieldName, string> & {
  department?: string;
  status?: string;
}) {
  return <div className="digital-id-card">
    <div className="digital-id-heading">
      <span className="digital-id-avatar" aria-hidden="true">{initialsOf(name, 'ST')}</span>
      <strong className="digital-id-name">{name}</strong>
    </div>
    <dl className="digital-id-details">
      <div><dt>Student ID</dt><dd>{studentId}</dd></div>
      <div><dt>Course and section</dt><dd>{course} · {section}</dd></div>
      <div><dt>Year level</dt><dd>{yearLevel}</dd></div>
      {department && <div><dt>Department</dt><dd><span className="scan-department-value">
        <DepartmentLogo department={department} />{department}
      </span></dd></div>}
      {status && <div><dt>Status</dt><dd><span className="status" data-status={status}>{statusLabel(status)}</span></dd></div>}
    </dl>
  </div>;
}

export function AttendanceForm({
  code,
  eventId,
  venue,
  startTime,
  endTime,
  checkingOut,
  signedIn,
  defaultValues,
}: {
  code: string;
  eventId: string;
  venue: EventVenue | null;
  startTime: string;
  endTime: string;
  checkingOut: boolean;
  signedIn: boolean;
  defaultValues?: DefaultValues;
}) {
  const [result, submit, pending] = useActionState(submitEventAttendance, null);
  const [interactive, setInteractive] = useState(false);
  const [step, setStep] = useState<1 | 2>(1);
  const [stepError, setStepError] = useState('');
  const [picker, setPicker] = useState<DetailPicker | null>(null);
  const [values, setValues] = useState<Record<FieldName, string>>({
    studentId: defaultValues?.studentId ?? '',
    name: defaultValues?.name ?? '',
    course: defaultValues?.course ?? '',
    yearLevel: defaultValues?.yearLevel ?? '',
    section: '',
  });
  const [locating, setLocating] = useState(false);
  const [coords, setCoords] = useState<AttendancePosition | null>(null);
  const [locationError, setLocationError] = useState('');
  const locationAttempt = useRef(0);
  const stepHeading = useRef<HTMLHeadingElement>(null);
  const previousStep = useRef(1);

  const activeStep = result?.ok ? 3 : step;
  const department = departmentForCourse(values.course);

  useEffect(() => { setInteractive(true); }, []);

  useEffect(() => {
    if (previousStep.current === activeStep) return;
    previousStep.current = activeStep;
    stepHeading.current?.focus({ preventScroll: true });
    stepHeading.current?.closest('section')?.scrollIntoView({ block: 'start' });
  }, [activeStep]);

  function requestLocation() {
    if (locating) return;
    const attempt = ++locationAttempt.current;
    setCoords(null);
    setLocationError('');
    if (!window.isSecureContext) {
      setLocationError('Open the attendance page using a trusted HTTPS address to share your location.');
      return;
    }
    if (!navigator.geolocation) {
      setLocationError('Open this link in a browser that supports location access, such as Safari or Chrome.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords: pos }) => {
        if (attempt !== locationAttempt.current) return;
        setCoords({ latitude: pos.latitude, longitude: pos.longitude, accuracy: pos.accuracy });
        setLocating(false);
      },
      error => {
        if (attempt !== locationAttempt.current) return;
        setLocating(false);
        setLocationError(
          error.code === 1
            ? 'Location access is blocked. In your browser’s settings for this website, set Location to Ask or Allow, then tap Retry Location.'
            : 'Your current location could not be found. Turn on location services and tap Retry Location.',
        );
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 },
    );
  }

  function handleContinue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const missing = Object.values(fields).find(field => !values[field.name].trim());
    if (missing) {
      setStepError(`Please ${'options' in missing ? 'select' : 'enter'} your ${missing.label.toLowerCase()}.`);
      return;
    }
    setStepError('');
    // Request location during the tap, before rendering the next step.
    requestLocation();
    setStep(2);
  }

  function handleFinalSubmit() {
    if (locating || pending || !coords) return;
    const form = new FormData();
    form.set('code', code);
    form.set('eventId', eventId);
    form.set('action', checkingOut ? 'check_out' : 'check_in');
    form.set('studentId', values.studentId.trim());
    form.set('name', values.name.trim());
    form.set('course', values.course.trim());
    form.set('yearLevel', values.yearLevel);
    form.set('section', values.section.trim());
    form.set('latitude', String(coords.latitude));
    form.set('longitude', String(coords.longitude));
    startTransition(() => submit(form));
  }

  function saveDetail(name: DetailPicker, value: string) {
    setValues(current => ({ ...current, [name]: value }));
    setStepError('');
    setPicker(null);
  }

  function renderField(name: 'studentId' | 'name') {
    const field = fields[name];
    return (
      <Field
        key={field.name}
        {...field}
        value={values[field.name]}
        disabled={!interactive}
        required
        onChange={event => {
          const next = event.target.value;
          setValues(current => ({ ...current, [field.name]: next }));
        }}
      />
    );
  }

  function renderPicker(name: DetailPicker) {
    const field = fields[name];
    const value = values[name];
    const selectedCourse = name === 'course' && courseOptions.find(course => course.value === value);
    const text = selectedCourse ? selectedCourse.text : value || pickerPrompts[name];
    return <div className="field" key={name}>
      <span>{field.label}</span>
      <button type="button" className="scan-picker-trigger" aria-haspopup="dialog" disabled={!interactive}
        aria-label={`${field.label}: ${text}`} onClick={() => setPicker(name)}>
        <span className={value ? undefined : 'muted'}>{text}</span>
      </button>
    </div>;
  }

  return (
    <>
      <ol className="step-indicator" aria-label="Attendance progress">
        {['Details', 'Location', 'Complete'].map((label, index) => {
          const number = index + 1;
          return <li key={label} className={`step-item${activeStep > number ? ' done' : ''}`} aria-current={activeStep === number ? 'step' : undefined}>
            <span className="step-num" aria-hidden="true">{number}</span>
            <span>{label}</span>
          </li>;
        })}
      </ol>

      {activeStep === 1 && (
        <section className="scan-card">
          <h2 className="scan-card-title" ref={stepHeading} tabIndex={-1}>Student details</h2>
          <form method="post" onSubmit={handleContinue} className="stack scan-form">
            {renderField('studentId')}
            {renderField('name')}
            {renderPicker('course')}
            <div className="scan-detail-pickers">
              {detailPickers.map(renderPicker)}
            </div>
            {department && <p className="scan-department">Department: <strong className="scan-department-value">
              <DepartmentLogo department={department} />{department}
            </strong></p>}
            <Notice error>{stepError}</Notice>
            <div className="scan-actions">
              <button className="primary scan-pill-btn" type="submit" disabled={!interactive}>
                Continue
              </button>
            </div>
          </form>
          {picker === 'course' && <AttendanceCoursePicker value={values.course} onSelect={value => saveDetail('course', value)}
            onClose={() => setPicker(null)} />}
          {picker === 'yearLevel' && <Dialog title="Select year level" onClose={() => setPicker(null)}>
            <div className="scan-picker-dialog scan-picker-options">
              {fields.yearLevel.options.map(year => <button key={year} type="button" className="secondary"
                aria-pressed={values.yearLevel === year} onClick={() => saveDetail('yearLevel', year)}>{year}</button>)}
            </div>
          </Dialog>}
          {picker === 'section' && <Dialog title="Enter section" onClose={() => setPicker(null)}>
            <form className="scan-picker-dialog stack" onSubmit={event => {
              event.preventDefault();
              const value = String(new FormData(event.currentTarget).get('section') ?? '');
              if (/^[A-Z]$/.test(value)) saveDetail('section', value);
            }}>
              <Field {...fields.section} defaultValue={values.section} required pattern="[A-Z]" onChange={event => {
                const input = event.currentTarget;
                input.value = input.value.replace(/[^a-z]/gi, '').slice(0, 1).toUpperCase();
              }} />
              <button type="submit" className="primary scan-pill-btn">Save section</button>
            </form>
          </Dialog>}
        </section>
      )}

      {activeStep === 2 && (
        <section className="scan-card scan-map-card">
          <AttendanceVenueMap venue={venue} position={coords} />
          <div className="scan-map-panel">
            <h2 className="scan-card-title" ref={stepHeading} tabIndex={-1}>Confirm your location</h2>
            <dl className="scan-schedule">
              <div><dt>Event starts</dt><dd><time dateTime={campusDate(startTime)?.toISOString()}>{dateText(startTime)}</time></dd></div>
              <div><dt>Event ends</dt><dd><time dateTime={campusDate(endTime)?.toISOString()}>{dateText(endTime)}</time></dd></div>
            </dl>

            <div
              className={`gps-box ${
                locationError ? 'gps-box-error' : coords ? 'gps-box-ok' : 'gps-box-pending'
              }`}
            >
              <svg
                className="gps-icon"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
                <circle cx="12" cy="10" r="3" />
              </svg>
              <div className="gps-body">
                <strong>Venue location</strong>
                <span role="status">
                  {locating
                    ? 'Finding your current location…'
                    : coords
                      ? 'Location found. We’ll check if you’re within the venue when you submit.'
                      : locationError || 'Share your location to record attendance.'}
                </span>
                {!locating && (
                  <button type="button" className="gps-retry-btn" onClick={requestLocation} disabled={pending}>
                    {coords ? 'Refresh Location' : locationError ? 'Retry Location' : 'Use My Location'}
                  </button>
                )}
              </div>
            </div>

            {!locating && !pending && result && !result.ok && (
              <div className="scan-error-wrap">
                <Notice error>{result.message}</Notice>
              </div>
            )}

            <details className="scan-review-details">
              <summary>Review student details</summary>
              <StudentSummary {...values} department={department} />
            </details>

            <div className="scan-actions scan-record-actions">
              <button
                type="button"
                className="primary scan-pill-btn"
                onClick={handleFinalSubmit}
                disabled={locating || pending || !coords}
              >
                {locating
                  ? 'Checking location…'
                  : pending
                    ? 'Saving…'
                    : checkingOut
                      ? 'Record Check-out'
                      : 'Record Attendance'}
              </button>
              <button
                type="button"
                className="secondary scan-pill-btn"
                onClick={() => {
                  locationAttempt.current += 1;
                  setLocating(false);
                  setStep(1);
                }}
                disabled={pending}
              >
                Edit details
              </button>
            </div>
          </div>
        </section>
      )}

      {activeStep === 3 && result?.ok && (
        <section className="scan-card scan-success-card">
          <div className="scan-success-icon" aria-hidden="true">
            <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </div>
          <h2 className="scan-success-title" ref={stepHeading} tabIndex={-1}>
            {result.record?.action === 'check_out' ? 'Check-out Recorded!' : 'Attendance Recorded!'}
          </h2>

          <StudentSummary
            name={result.record?.studentName || values.name}
            studentId={result.record?.studentId || values.studentId}
            course={result.record?.course || values.course}
            section={result.record?.section || values.section}
            yearLevel={result.record?.yearLevel || values.yearLevel}
            department={departmentForCourse(result.record?.course || values.course)}
            status={result.record?.status || 'present'}
          />

          <div className="scan-actions">
            {signedIn ? (
              <Link href="/dashboard" className="primary scan-pill-btn">
                Back to Dashboard
              </Link>
            ) : (
              <button
                type="button"
                className="primary scan-pill-btn"
                onClick={() => window.location.reload()}
              >
                Start Over
              </button>
            )}
          </div>
        </section>
      )}
    </>
  );
}

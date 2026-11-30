'use client';

import Link from 'next/link';
import { startTransition, useActionState, useEffect, useState, type FormEvent } from 'react';
import { Field, Notice } from '@/components/common';
import { courseOptions, departmentForCourse, years } from '@/lib/student-options';
import { submitEventAttendance } from './actions';

const fields = [
  { name: 'studentId', label: 'Student ID Number', maxLength: 50, placeholder: '00-0000-000' },
  { name: 'name', label: 'Full Name', maxLength: 100, placeholder: 'Juan Dela Cruz', autoComplete: 'name' },
  { name: 'course', label: 'Course', options: courseOptions, optionalLabel: 'Select course' },
  { name: 'yearLevel', label: 'Year level', options: years, optionalLabel: 'Select year level' },
  { name: 'section', label: 'Section', maxLength: 50, placeholder: 'e.g. 2A' },
] as const;

type FieldName = (typeof fields)[number]['name'];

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

export function AttendanceForm({
  code,
  eventId,
  eventTitle,
  eventLocation,
  checkingOut,
  signedIn,
  defaultValues,
}: {
  code: string;
  eventId: string;
  eventTitle: string;
  eventLocation?: string;
  checkingOut: boolean;
  signedIn: boolean;
  defaultValues?: DefaultValues;
}) {
  const [result, submit, pending] = useActionState(submitEventAttendance, null);
  const [interactive, setInteractive] = useState(false);
  const [step, setStep] = useState<1 | 2>(1);
  const [stepError, setStepError] = useState('');
  const [values, setValues] = useState<Record<FieldName, string>>({
    studentId: defaultValues?.studentId ?? '',
    name: defaultValues?.name ?? '',
    course: defaultValues?.course ?? '',
    yearLevel: defaultValues?.yearLevel ?? '',
    section: '',
  });
  const [locating, setLocating] = useState(false);
  const [coords, setCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [locationError, setLocationError] = useState('');

  const activeStep = result?.ok ? 3 : step;
  const department = departmentForCourse(values.course);

  useEffect(() => { setInteractive(true); }, []);

  function requestLocation() {
    if (locating) return;
    setLocationError('');
    if (!window.isSecureContext || !navigator.geolocation) {
      setLocationError('Open the attendance page over HTTPS on a device that supports location access.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords: pos }) => {
        setCoords({ latitude: pos.latitude, longitude: pos.longitude });
        setLocating(false);
      },
      error => {
        setCoords(null);
        setLocating(false);
        setLocationError(
          error.code === 1
            ? 'Allow location access in your browser, then tap Retry Location.'
            : 'Your current location could not be found. Turn on location services and tap Retry Location.',
        );
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 12000 },
    );
  }

  useEffect(() => {
    if (step === 2 && !coords && !locating && !locationError) {
      requestLocation();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  function handleContinue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const missing = fields.find(field => !values[field.name].trim());
    if (missing) {
      setStepError(`Please ${'options' in missing ? 'select' : 'enter'} your ${missing.label.toLowerCase()}.`);
      return;
    }
    setStepError('');
    setStep(2);
  }

  function handleFinalSubmit() {
    if (locating || pending) return;
    if (!coords) {
      requestLocation();
      return;
    }
    const form = new FormData();
    form.set('code', code);
    form.set('eventId', eventId);
    form.set('studentId', values.studentId.trim());
    form.set('name', values.name.trim());
    form.set('course', values.course.trim());
    form.set('yearLevel', values.yearLevel);
    form.set('section', values.section.trim());
    form.set('latitude', String(coords.latitude));
    form.set('longitude', String(coords.longitude));
    startTransition(() => submit(form));
  }

  function renderField(field: (typeof fields)[number]) {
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

  return (
    <>
      <div className="step-indicator" aria-label="Attendance progress">
        <div className={`step-item${activeStep === 1 ? ' active' : activeStep > 1 ? ' done' : ''}`}>
          <span className="step-num">1</span>
          <span>Enter Details</span>
        </div>
        <div className={`step-item${activeStep === 2 ? ' active' : activeStep > 2 ? ' done' : ''}`}>
          <span className="step-num">2</span>
          <span>Verify &amp; Location</span>
        </div>
        <div className={`step-item${activeStep === 3 ? ' active' : ''}`}>
          <span className="step-num">3</span>
          <span>Complete</span>
        </div>
      </div>

      {activeStep === 1 && (
        <section className="scan-card">
          <h2 className="scan-card-title">
            {checkingOut ? 'Enter Your Details to Check Out' : 'Enter Your Student Details'}
          </h2>

          <div className="event-banner">
            <div className="event-banner-eyebrow">Active Event</div>
            <div className="event-banner-title">{eventTitle}</div>
            <div className="event-banner-meta">
              <span className="event-action-pill">{checkingOut ? 'Check-out' : 'Check-in'}</span>
              {eventLocation && <span className="muted">{eventLocation}</span>}
              <span className="muted">
                {signedIn ? '· Signed-in student' : '· Guest / Open submission'}
              </span>
            </div>
          </div>

          <form method="post" onSubmit={handleContinue} className="stack scan-form-narrow">
            {renderField(fields[0])}
            {renderField(fields[1])}
            <div className="field-grid">
              {renderField(fields[2])}
              {renderField(fields[3])}
            </div>
            {department && <p className="muted scan-department">Department: <strong>{department}</strong></p>}
            {renderField(fields[4])}
            <Notice error>{stepError}</Notice>
            <div className="scan-actions">
              <button className="primary scan-pill-btn" type="submit" disabled={!interactive}>
                Continue
              </button>
            </div>
          </form>
        </section>
      )}

      {activeStep === 2 && (
        <section className="scan-card">
          <h2 className="scan-card-title">Step 2: Verify &amp; Confirm Location</h2>

          <div className="digital-id-card">
            <div className="digital-id-avatar" aria-hidden="true">
              <span>{initialsOf(values.name, 'ST')}</span>
            </div>
            <div className="digital-id-eyebrow">Verify Student Identity</div>
            <div className="digital-id-name">{values.name.trim() || '—'}</div>
            <div className="digital-id-details">
              <div>
                <span>Student ID:</span>
                <strong>{values.studentId.trim() || '—'}</strong>
              </div>
              <div>
                <span>Course &amp; Section:</span>
                <strong>
                  {values.course.trim()} {values.section.trim()}
                </strong>
              </div>
              <div>
                <span>Year level:</span>
                <strong>{values.yearLevel}</strong>
              </div>
              {department && <div><span>Department:</span><strong>{department}</strong></div>}
              <div>
                <span>Event:</span>
                <strong className="digital-id-event">{eventTitle}</strong>
              </div>
              <div>
                <span>Action:</span>
                <strong>{checkingOut ? 'Check-out' : 'Check-in'}</strong>
              </div>
            </div>
          </div>

          <div
            className={`gps-box ${
              locationError ? 'gps-box-error' : coords ? 'gps-box-ok' : 'gps-box-pending'
            }`}
            role="status"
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
              <span>
                {locating
                  ? 'Acquiring location for venue verification…'
                  : coords
                    ? 'Location acquired. Ready to verify venue radius on submit.'
                    : locationError || 'Location verification is required to record attendance.'}
              </span>
              {!locating && (
                <button type="button" className="gps-retry-btn" onClick={requestLocation} disabled={pending}>
                  {coords ? 'Refresh Location' : 'Retry Location'}
                </button>
              )}
            </div>
          </div>

          {!locating && !pending && result && !result.ok && (
            <div className="scan-error-wrap">
              <Notice error>{result.message}</Notice>
            </div>
          )}

          <div className="scan-actions">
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
              onClick={() => setStep(1)}
              disabled={pending}
            >
              Back to Step 1
            </button>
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
          <h2 className="scan-success-title">
            {result.record?.action === 'check_out' ? 'Check-out Recorded!' : 'Attendance Recorded!'}
          </h2>

          <div className="digital-id-card scan-summary-card">
            <div className="digital-id-avatar" aria-hidden="true">
              <span>{initialsOf(result.record?.studentName || values.name, 'ST')}</span>
            </div>
            <div className="digital-id-name">{result.record?.studentName || values.name}</div>
            <div className="digital-id-details">
              <div>
                <span>Student ID:</span>
                <strong>{result.record?.studentId || values.studentId}</strong>
              </div>
              <div>
                <span>Course &amp; Section:</span>
                <strong>
                  {result.record?.course || values.course} {result.record?.section || values.section}
                </strong>
              </div>
              <div>
                <span>Year level:</span>
                <strong>{result.record?.yearLevel || values.yearLevel}</strong>
              </div>
              {department && <div><span>Department:</span><strong>{department}</strong></div>}
              <div>
                <span>Status:</span>
                <span className="status" data-status={result.record?.status || 'present'}>
                  {statusLabel(result.record?.status || 'present')}
                </span>
              </div>
            </div>
          </div>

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

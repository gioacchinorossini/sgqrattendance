'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { genders, years } from '../lib/client';
import { courseOptions, departmentForCourse } from '../lib/student-options';
import { eventAttendancePath } from '../lib/event-attendance-link';
import { Field, Notice } from './common';

export function Brand() {
  return <span className="brand">
    <span className="brand-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 5a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2m-6 9 2 2 4-4" />
    </svg></span>
    SG Attendance
  </span>;
}

export function AuthForm({ register = false, eventCode, eventTitle, error, switchingAccount = false, embedded = false }: {
  register?: boolean;
  eventCode?: string;
  eventTitle?: string;
  error?: string;
  switchingAccount?: boolean;
  embedded?: boolean;
}) {
  const [course, setCourse] = useState('');
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    const courseInput = form.current?.elements.namedItem('course');
    if (courseInput instanceof HTMLSelectElement) setCourse(courseInput.value);
  }, []);
  const Container = embedded ? 'div' : 'main';
  const Heading = embedded ? 'h2' : 'h1';
  const containerClass = embedded ? 'auth-embedded auth-shell-event' : eventCode ? 'auth-shell auth-shell-event' : 'auth-shell';
  return <Container className={containerClass}>
    <section className="auth-content">
      <div className={'auth-form' + (register ? ' auth-form-wide' : '')}>
        {!embedded && <Brand />}
        <Heading>{register ? 'Create your account' : 'Sign in'}</Heading>
        {eventTitle && <p>Sign in as a student to record attendance{!embedded && <> for <strong>{eventTitle}</strong></>}.</p>}
        {switchingAccount && <p className="muted">Use a private window to keep your staff session open while signing in as a student.</p>}
        <form ref={form} method="post" action="/api/auth/form" className="stack">
          <input type="hidden" name="flow" value={register ? 'register' : 'login'} />
          {eventCode && <input type="hidden" name="eventCode" value={eventCode} />}
          <div className={register ? 'field-grid' : 'stack'}>
            {register && <Field label="Full name" name="name" autoComplete="name" required maxLength={100} />}
            <Field label={register ? 'Email address' : 'Username or email'} name="email"
              type={register ? 'email' : 'text'} autoComplete="username" required />
            {register && <>
              <Field label="Student ID" name="studentId" placeholder="00-0000-000" pattern="[0-9]{2}-[0-9]{4}-[0-9]{3}" required />
              <Field label="Year level" name="yearLevel" options={years} optionalLabel="Select year" required />
              <Field label="Course" name="course" options={courseOptions} optionalLabel="Select course"
                onChange={event => setCourse(event.target.value)} required />
              <label className="field"><span>Department</span>
                <input value={departmentForCourse(course) ?? ''} placeholder="Set by course" readOnly />
              </label>
              <Field label="Gender" name="gender" options={genders} optionalLabel="Select gender" required />
              <Field label="Birth date" name="birthdate" type="date" required />
            </>}
            <Field label="Password" name="password" type="password" autoComplete={register ? 'new-password' : 'current-password'}
              minLength={register ? 8 : undefined} required />
            {register && <Field label="Confirm password" name="confirmPassword" type="password" autoComplete="new-password" required />}
          </div>
          {register && <small>Use your csab.edu.ph email and a password with at least eight characters, including a letter and a number.</small>}
          <Notice error>{error}</Notice>
          <button type="submit" className="primary">{register ? 'Create account' : 'Sign in'}</button>
        </form>
        <p className="muted auth-switch">{register ? 'Already registered?' : 'New student?'} <Link href={register
          ? (eventCode ? eventAttendancePath(eventCode, true) : '/')
          : (eventCode ? '/register?' + new URLSearchParams({ eventCode }) : '/register')}>{register ? 'Sign in' : 'Create an account'}</Link></p>
        {!register && !eventCode && <p className="muted auth-switch"><a href="/admin/login">Administrator sign-in</a></p>}
      </div>
    </section>
  </Container>;
}

'use client';

import { useState } from 'react';
import { api, courses, dateText, departments, downloadCsv, genders, years } from '../lib/client';
import { Dialog, Feedback, Field, ResourceState, Status, Table, formValues, useAction, useResource } from './common';

export function EventEditor({ event, close, reload }) {
  const action = useAction();
  const [mode, setMode] = useState(event?.attendance_mode || 'staff_scan');
  const locations = useResource('locations/list');
  const organizers = useResource('organizers/list');
  const dateInput = date => date?.replace(' ', 'T').slice(0, 16);
  const locationNames = locations.data?.locations?.map(item => item.name) ?? [];
  const organizerNames = organizers.data?.organizers?.map(item => item.name) ?? [];

  async function save(submission) {
    const values = formValues(submission);
    const isActive = Boolean(values.is_active);
    const endpoint = event ? 'events/update' : 'events/create';
    if (await action.run(async () => {
      if (values.end_time <= values.start_time) throw new Error('End time must follow start time.');
      return api(endpoint, { ...values, require_sign_in: values.require_sign_in !== 'false', is_active: isActive, id: event?.id });
    })) { reload(); close(); }
  }
  async function remove() {
    if (!window.confirm('Delete this event and its related attendance and surveys?')) return;
    if (await action.run(() => api('events/delete', { id: event.id }))) { reload(); close(); }
  }

  return <Dialog title={event ? 'Edit event' : 'Create event'} onClose={close}>
    <form onSubmit={save} className="stack">
      <Field label="Event title" name="title" defaultValue={event?.title} maxLength={200} required />
      <Field label="Attendance mode" name="attendance_mode" value={mode} onChange={event => setMode(event.target.value)} options={[
        { value: 'staff_scan', text: 'Staff scan student QR codes' },
        { value: 'event_qr', text: 'Students scan the event QR code' },
      ]} />
      <div hidden={mode !== 'event_qr'}>
        <Field label="Student sign-in" name="require_sign_in" defaultValue={String(event?.require_sign_in !== false)} options={[
          { value: 'true', text: 'Require sign-in' },
          { value: 'false', text: 'Allow attendance without signing in' },
        ]} />
      </div>
      <Field label="Description" name="description" type="textarea" defaultValue={event?.description} />
      <div className="field-grid">
        <Field label="Starts (campus time)" name="start_time" type="datetime-local" defaultValue={dateInput(event?.start_time)} required />
        <Field label="Ends (campus time)" name="end_time" type="datetime-local" defaultValue={dateInput(event?.end_time)} required />
        <Field label="Location" name="location" list="locations" defaultValue={event?.location} required />
        <datalist id="locations">{locationNames.map(name => <option key={name} value={name} />)}</datalist>
        <Field label="Organizer" name="organizer" list="organizers" defaultValue={event?.organizer ?? ''} />
        <datalist id="organizers">{organizerNames.map(name => <option key={name} value={name} />)}</datalist>
        <Field label="Target department" name="target_department" options={includeValue(departments, event?.target_department)}
          optionalLabel="All departments" defaultValue={event?.target_department ?? ''} />
        <Field label="Target course" name="target_course" options={includeValue(courses, event?.target_course)}
          optionalLabel="All courses" defaultValue={event?.target_course ?? ''} />
        <Field label="Target year" name="target_year_level" options={includeValue(years, event?.target_year_level)}
          optionalLabel="All years" defaultValue={event?.target_year_level ?? ''} />
      </div>
      {event && <label className="check"><input type="checkbox" name="is_active" defaultChecked={event.is_active} /> Event active</label>}
      <Feedback action={action} />
      <div className="button-row spread">
        {event && <button className="danger" type="button" onClick={remove} disabled={action.busy}>Delete event</button>}
        <button className="primary" disabled={action.busy}>{event ? 'Save changes' : 'Create event'}</button>
      </div>
    </form>
  </Dialog>;
}

function includeValue(values, value) {
  return value && !values.includes(value) ? [...values, value] : values;
}

export function Users() {
  const users = useResource('users/admin_list');
  const [accountId, setAccountId] = useState('');
  const [selected, setSelected] = useState(null);
  const accounts = users.data?.users ?? [];
  const selectedId = accounts.some(account => account.id === accountId) ? accountId : '';
  const rows = accounts.filter(account => !selectedId || account.id === selectedId);
  return <section>
    <div className="toolbar">
      <Field label="Account" value={selectedId} onChange={event => setAccountId(event.target.value)} optionalLabel="All accounts"
        options={accounts.map(account => ({ value: account.id, text: account.name + ' · ' + account.email }))} />
      <button className="secondary" onClick={() => setSelected({})}>Add student</button>
    </div>
    <ResourceState resource={users} />
    {users.data && <Table rows={rows} columns={[
      { title: 'Name', render: row => row.name },
      { title: 'Email', render: row => row.email },
      { title: 'Student ID', render: row => row.student_id || '—' },
      { title: 'Department', render: row => row.department || '—' },
      { title: 'Course', render: row => row.course || '—' },
      { title: 'Role', render: row => <Status value={row.role} /> },
      { title: 'Actions', render: row => <button className="secondary" onClick={() => setSelected(row)}>Edit</button> },
    ]} />}
    {selected && <UserEditor user={selected} close={() => setSelected(null)} reload={users.reload} />}
  </section>;
}

function UserEditor({ user, close, reload }) {
  const action = useAction();
  const editing = Boolean(user.id);
  async function save(event) {
    const values = formValues(event);
    const data = editing ? { ...values, id: user.id } :
      { ...values, studentId: values.student_id, yearLevel: values.year_level };
    if (await action.run(() => api(editing ? 'users/admin_update' : 'register', data))) { reload(); close(); }
  }
  return <Dialog title={editing ? 'Edit account' : 'Add student'} onClose={close}>
    <form className="stack" onSubmit={save}>
      <div className="field-grid">
        <Field label="Name" name="name" defaultValue={user.name} required />
        <Field label="Email" name="email" type="email" defaultValue={user.email} required />
        <Field label="Student ID" name="student_id" defaultValue={user.student_id} required />
        <Field label="Year level" name="year_level" options={includeValue(years, user.year_level)} optionalLabel="Select year" defaultValue={user.year_level ?? ''} required={!editing} />
        <Field label="Department" name="department" options={includeValue(departments, user.department)} optionalLabel="Select department" defaultValue={user.department ?? ''} required={!editing} />
        <Field label="Course" name="course" options={includeValue(courses, user.course)} optionalLabel="Select course" defaultValue={user.course ?? ''} required={!editing} />
        <Field label="Gender" name="gender" options={includeValue(genders, user.gender)} optionalLabel="Select gender" defaultValue={user.gender ?? ''} required={!editing} />
        <Field label="Birth date" name="birthdate" type="date" defaultValue={user.birthdate ?? ''} required={!editing} />
        {editing ? <Field label="Role" name="role" options={['student', 'officer', 'admin']} defaultValue={user.role} /> :
          <Field label="Password" name="password" type="password" minLength={8} autoComplete="new-password" required />}
      </div>
      <Feedback action={action} />
      <button className="primary" disabled={action.busy}>{editing ? 'Save changes' : 'Add student'}</button>
    </form>
  </Dialog>;
}

export function Analytics({ navigate }) {
  const [status, setStatus] = useState('all');
  const [date, setDate] = useState('all');
  const [sort, setSort] = useState('date');
  const report = useResource('events/admin_analytics', { status_filter: status, date_filter: date, sort_by: sort });
  const rows = report.data?.events ?? [];
  const summary = report.data?.summary;
  const columns = [
    { title: 'Event', render: row => row.title },
    { title: 'Starts', render: row => dateText(row.start_time) },
    { title: 'Status', render: row => <Status value={row.status} /> },
    { title: 'Attendees', render: row => row.total_attendees },
    { title: 'Present', render: row => row.present_count },
    { title: 'Late', render: row => row.late_count },
    { title: 'Absent', render: row => row.absent_count },
    { title: 'Left early', render: row => row.left_early_count },
    { title: 'Attendance rate', render: row => row.attendance_rate + '%' },
    { title: 'Records', render: row => <button className="secondary" onClick={() => navigate('Attendance', String(row.id))}>View</button> },
  ];
  return <>
    {summary && <div className="metrics">
      {[['Total events', summary.total_events], ['Active', summary.active_events], ['Completed', summary.completed_events]].map(([title, value]) =>
        <div className="metric" key={title}><span>{title}</span><strong>{value}</strong></div>)}
    </div>}
    <section>
      <div className="toolbar">
        <Field label="Event status" value={status} onChange={event => setStatus(event.target.value)} options={['all', 'upcoming', 'active', 'completed']} />
        <Field label="Date range" value={date} onChange={event => setDate(event.target.value)} options={['all', 'today', 'week', 'month', 'year']} />
        <Field label="Sort by" value={sort} onChange={event => setSort(event.target.value)} options={['date', 'title', 'attendance']} />
        <button className="secondary" disabled={!rows.length} onClick={() => downloadCsv('event-analytics',
          ['Event', 'Start', 'Status', 'Attendees', 'Present', 'Late', 'Absent', 'Left early', 'Rate'],
          rows.map(row => [row.title, row.start_time, row.status, row.total_attendees, row.present_count,
            row.late_count, row.absent_count, row.left_early_count, row.attendance_rate]))}>Export CSV</button>
      </div>
      <ResourceState resource={report} />
      {report.data && <Table rows={rows} columns={columns} />}
    </section>
  </>;
}

export function ReferenceLists() {
  return <div className="cards"><ReferenceList type="locations" title="Locations" /><ReferenceList type="organizers" title="Organizers" /></div>;
}

function ReferenceList({ type, title }) {
  const resource = useResource(type + '/list');
  const action = useAction();
  const rows = resource.data?.[type] ?? [];

  async function save(event) {
    const form = event.currentTarget;
    const values = formValues(event);
    if (await action.run(() => api(type + '/create', values), 'Saved.')) { form.reset(); resource.reload(); }
  }
  async function remove(id) {
    if (!window.confirm('Remove this entry from the list?')) return;
    if (await action.run(() => api(type + '/delete', { id }), 'Removed.')) resource.reload();
  }
  return <section className="card stack">
    <h2>{title}</h2>
    <form className="stack" onSubmit={save}>
      <Field label="Name" name="name" required maxLength={200} />
      <Field label="Description" name="description" />
      <button className="primary" disabled={action.busy}>Add to list</button>
    </form>
    <Feedback action={action} />
    <ResourceState resource={resource} />
    {resource.data && <Table rows={rows} columns={[
      { title: 'Name', render: row => row.name },
      { title: 'Description', render: row => row.description || '—' },
      { title: 'Actions', render: row => <button className="secondary" disabled={action.busy} onClick={() => remove(row.id)}>Remove</button> },
    ]} />}
  </section>;
}

export function Settings() {
  const settings = useResource('settings');
  const action = useAction();
  const values = settings.data?.settings;
  async function save(event) {
    const fields = formValues(event);
    const updated = {
      auto_status_detection: Boolean(fields.auto_status_detection),
      late_grace_period: Number(fields.late_grace_period),
      update_frequency: fields.update_frequency,
      system_status: fields.system_status,
    };
    if (await action.run(() => api('settings', { settings: updated }), 'Settings saved.')) settings.reload();
  }
  return <section className="card">
    <ResourceState resource={settings} />
    {values && <form onSubmit={save} className="stack">
      <label className="check"><input type="checkbox" name="auto_status_detection" defaultChecked={values.auto_status_detection?.value} /> Detect early departures and late arrivals for staff-scanned events without a recorded opening time</label>
      <div className="field-grid">
        <Field label="Staff scanning late grace period (minutes)" name="late_grace_period" type="number" min="0" max="120" defaultValue={values.late_grace_period?.value ?? 15} required />
        <Field label="Update frequency" name="update_frequency" options={['realtime', 'batch', 'manual']} defaultValue={values.update_frequency?.value ?? 'realtime'} />
        <Field label="System status" name="system_status" options={['active', 'maintenance', 'disabled']} defaultValue={values.system_status?.value ?? 'active'} />
      </div>
      <button className="primary" disabled={action.busy}>Save settings</button>
    </form>}
    <Feedback action={action} />
  </section>;
}

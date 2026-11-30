'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, dateText, eventStatus, label } from '../lib/client';
import { Brand } from './auth';
import { Feedback, Field, ResourceState, Status, useAction, useResource } from './common';
import { Attendance, Scanner } from './attendance';
import { Analytics, EventEditor, ReferenceLists, Settings, Users } from './manage';
import { StudentCard, Surveys } from './surveys';
import { ScanEventQr, ShowEventQr } from './event-qr';

const pages = {
  student: ['Events', 'Calendar', 'Attendance', 'My QR'],
  officer: ['Events', 'Calendar', 'Scanner', 'Attendance'],
  admin: ['Events', 'Calendar', 'Scanner', 'Attendance', 'Analytics', 'Students', 'Locations & organizers', 'Settings'],
};

export function Dashboard({ user }) {
  const router = useRouter();
  const action = useAction();
  const events = useResource('events/list');
  const [page, setPage] = useState('Events');
  const [eventId, setEventId] = useState('');
  const [detail, setDetail] = useState(null);
  const allEvents = events.data?.events ?? [];
  const isAdmin = user.role === 'admin';
  const isStaff = user.role !== 'student';

  function navigate(next, id = '') {
    setEventId(id);
    setDetail(null);
    setPage(next);
  }

  async function logout() {
    if (await action.run(() => api('logout'))) {
      router.replace('/');
      router.refresh();
    }
  }

  return <div className="workspace">
    <header className="portal-topbar">
      <Brand />
      <div className="identity">
        <span className="avatar" aria-hidden="true">{user.name?.trim().charAt(0).toUpperCase()}</span>
        <div><strong>{user.name}</strong><small>{label(user.role)}</small></div>
        <button className="sign-out" onClick={logout} disabled={action.busy}>Sign out</button>
      </div>
    </header>
    <aside className="sidebar">
      <nav aria-label="Dashboard">
        {pages[user.role].map(item => <button key={item} aria-current={item === page ? 'page' : undefined}
          onClick={() => navigate(item)}>{item}</button>)}
      </nav>
    </aside>
    <main className="workspace-main">
      <header className="page-heading">
        <div><h1>{page}</h1><p>{({
          Events: 'Browse campus events and their details.',
          Calendar: 'Find events by date.',
          Scanner: 'Record student check-in and check-out.',
          Attendance: isStaff ? 'View and export attendance records by event.' : 'Review your check-in and check-out history.',
          Analytics: 'Review event participation and attendance status.',
          Students: 'Find accounts and update student details.',
          'My QR': 'Show this QR code to an attendance officer.',
          'Locations & organizers': 'Manage the lists used when creating events.',
          Settings: 'Configure automatic attendance status and the late grace period.',
        })[page]}</p></div>
        {isAdmin && page === 'Events' && <button className="primary" onClick={() => setDetail({ type: 'event' })}>Create event</button>}
      </header>
      <Feedback action={action} />
      {['Events', 'Calendar', 'Scanner'].includes(page) && <ResourceState resource={events} />}
      {page === 'Events' && events.data && <EventList events={allEvents} admin={isAdmin} staff={isStaff}
        open={(type, event) => setDetail({ type, event })} navigate={navigate} />}
      {page === 'Calendar' && events.data && <Calendar events={allEvents} onSelect={event => setDetail({ type: 'info', event })} />}
      {page === 'Scanner' && <Scanner key={eventId} events={allEvents} initialEvent={eventId} />}
      {page === 'Attendance' && <Attendance key={eventId} events={allEvents} user={user} initialEvent={eventId} />}
      {page === 'My QR' && <StudentCard user={user} />}
      {page === 'Analytics' && <Analytics navigate={navigate} />}
      {page === 'Students' && <Users />}
      {page === 'Locations & organizers' && <ReferenceLists />}
      {page === 'Settings' && <Settings />}
      {detail?.type === 'event' && <EventEditor event={detail.event} close={() => setDetail(null)} reload={events.reload} />}
      {detail?.type === 'survey' && <Surveys event={detail.event} admin={isAdmin} close={() => setDetail(null)} />}
      {detail?.type === 'qr' && <StudentCard event={detail.event} user={user} close={() => setDetail(null)} />}
      {detail?.type === 'scanEventQr' && <ScanEventQr event={detail.event} close={() => setDetail(null)} />}
      {detail?.type === 'showEventQr' && <ShowEventQr event={detail.event} close={() => setDetail(null)} />}
      {detail?.type === 'info' && <Surveys event={detail.event} admin={isAdmin}
        close={() => setDetail(null)} />}
    </main>
  </div>;
}

function EventList({ events, admin, staff, open, navigate }) {
  const [status, setStatus] = useState('');
  const counts = {
    upcoming: events.filter(event => eventStatus(event) === 'Upcoming').length,
    progress: events.filter(event => eventStatus(event) === 'In progress').length,
    completed: events.filter(event => eventStatus(event) === 'Completed').length,
  };
  const shown = status ? events.filter(event => eventStatus(event) === status) : events;
  return <>
    <div className="metrics">
      {[['Upcoming', counts.upcoming], ['In progress', counts.progress], ['Completed', counts.completed]].map(([title, value]) =>
        <div className="metric" key={title}><span>{title}</span><strong>{value}</strong></div>)}
    </div>
    <div className="toolbar">
      <Field label="Status" value={status} onChange={event => setStatus(event.target.value)}
        options={['Upcoming', 'In progress', 'Completed', 'Inactive']} optionalLabel="All statuses" />
    </div>
    {shown.length ? <div className="cards">{shown.map(event => <article className="card event-card" key={event.id}>
      <div className="event-meta"><span>{dateText(event.start_time, false)}</span><Status value={eventStatus(event)} /></div>
      <h2>{event.title}</h2>
      <p>{event.location || 'Location to be announced'}{event.organizer ? ' · ' + event.organizer : ''}</p>
      <p>{dateText(event.start_time)} – {dateText(event.end_time)}</p>
      {event.description && <p className="event-description">{event.description}</p>}
      <div className="button-row">
        {staff ? <>
          <button className="secondary" onClick={() => navigate('Attendance', event.id)}>Attendance</button>
          {event.is_active && (event.attendance_mode === 'event_qr'
            ? <button className="primary" onClick={() => open('showEventQr', event)}>Show event QR</button>
            : <button className="secondary" onClick={() => navigate('Scanner', event.id)}>Scan</button>)}
        </> : event.attendance_mode === 'event_qr'
          ? <button className="primary" onClick={() => open('scanEventQr', event)}>Scan event QR</button>
          : eventStatus(event) !== 'Completed' && <button className="primary" onClick={() => open('qr', event)}>Show QR</button>}
        <button className="secondary" onClick={() => open('survey', event)}>Surveys</button>
        {admin && <button className="secondary" onClick={() => open('event', event)}>Edit</button>}
      </div>
    </article>)}</div> : <p className="empty">No events match your filters.</p>}
  </>;
}

function Calendar({ events, onSelect }) {
  const [month, setMonth] = useState(() => {
    const date = new Date();
    return new Date(date.getFullYear(), date.getMonth(), 1);
  });
  const year = month.getFullYear();
  const index = month.getMonth();
  const last = new Date(year, index + 1, 0).getDate();
  const monthKey = String(year) + '-' + String(index + 1).padStart(2, '0');
  const cells = Array.from({ length: Math.ceil((month.getDay() + last) / 7) * 7 }, (_, i) => {
    const day = i - month.getDay() + 1;
    return day > 0 && day <= last ? day : null;
  });
  return <section className="card">
    <div className="toolbar spread">
      <h2>{new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric' }).format(month)}</h2>
      <div className="button-row">
        <button className="secondary" onClick={() => setMonth(new Date(year, index - 1, 1))}>Previous month</button>
        <button className="secondary" onClick={() => setMonth(new Date(year, index + 1, 1))}>Next month</button>
      </div>
    </div>
    <div className="table-scroll"><div className="calendar">
      {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => <div className="weekday" key={day}>{day}</div>)}
      {cells.map((day, i) => {
        const key = monthKey + '-' + String(day).padStart(2, '0');
        return <div className="calendar-day" key={i}>{day && <>
          <span>{day}</span>
          {events.filter(event => event.start_time.slice(0, 10) <= key && event.end_time.slice(0, 10) >= key)
            .map(event => <button key={event.id} onClick={() => onSelect(event)}>{event.title}</button>)}
        </>}</div>;
      })}
    </div></div>
  </section>;
}

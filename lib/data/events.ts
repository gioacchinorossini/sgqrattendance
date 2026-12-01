import { query, transaction } from '../db.mts';
import { choice, date, eligible, fail, found, id, now, text } from './shared';
import { createEventCode, type EventScanAction } from '../session';
import { eventAttendancePath } from '../event-attendance-link';
import { requireEventVenue } from './event-venue';
import { normalizeCourse, normalizeDepartment } from '../student-options';

export type EventRecord = {
  id: string;
  title: string;
  description: string | null;
  start_time: string;
  end_time: string;
  created_at: string | null;
  updated_at: string | null;
  location: string | null;
  organizer: string | null;
  target_department: string | null;
  target_course: string | null;
  target_year_level: string | null;
  attendance_mode: 'staff_scan' | 'event_qr';
  attendance_qr_action: EventScanAction;
  require_sign_in: boolean;
  is_active: boolean;
  attendance_is_open: boolean;
  attendance_opened_at: string | null;
};

export const eventAttendanceClosed = `end_time <= ${now}`;
export const eventAttendanceClosedMessage = 'Attendance is closed because this event has ended.';
export const eventAttendanceNotOpenMessage = 'Attendance is currently closed. Reload this page Later.';

type EventAnalyticsRow = EventRecord & {
  status: 'active' | 'upcoming' | 'completed' | 'inactive'; total_attendees: number;
  present_count: number; late_count: number; absent_count: number; left_early_count: number;
};

export async function listEvents(user) {
  const { rows } = await query<EventRecord>('select * from attendance_app.events order by start_time desc, id desc');
  return { events: user.role === 'student' ? rows.filter(event => event.is_active && eligible(event, user)) : rows };
}

export async function requireVisibleEvent(eventId, user, run = query) {
  const event = found(await run<EventRecord & { attendance_closed: boolean }>(
    `select *, ${eventAttendanceClosed} as attendance_closed from attendance_app.events where id=$1`, [eventId]), 'Event not found.');
  if (user.role === 'student' && (!event.is_active || !eligible(event, user))) fail(404, 'Event not found.');
  return event;
}

export async function saveEvent(body, user, editing) {
  const start = date(body.start_time, 'start time', true);
  const end = date(body.end_time, 'end time', true);
  if (end <= start) fail(400, 'End time must follow start time.');
  if (body.require_sign_in !== undefined && typeof body.require_sign_in !== 'boolean') {
    fail(400, 'Choose a valid event sign-in setting.');
  }
  const optional = { nullable: true };
  const department = text(body.target_department, 'target department', 100, optional);
  const course = text(body.target_course, 'target course', 100, optional);
  const values = [
    text(body.title, 'title', 200, { required: true }), text(body.description, 'description', 20000, optional), start, end,
    text(body.location, 'location', 200, optional), text(body.organizer, 'organizer', 200, optional),
    normalizeDepartment(department) ?? department, normalizeCourse(course) ?? course,
    text(body.target_year_level, 'target year', 50, optional),
    body.attendance_mode === undefined && editing ? null :
      choice(body.attendance_mode ?? 'staff_scan', 'attendance mode', ['staff_scan', 'event_qr']),
  ];
  const result = editing ? await query<EventRecord>(
    'update attendance_app.events set title=$1, description=$2, start_time=$3, end_time=$4, location=$5, organizer=$6, ' +
    'target_department=$7, target_course=$8, target_year_level=$9, attendance_mode=coalesce($10,attendance_mode), ' +
    'require_sign_in=coalesce($11,require_sign_in), is_active=$12, updated_at=' + now + ' where id=$13 returning *',
    [...values, body.require_sign_in ?? null, body.is_active !== false, id(body.id, 'event ID')],
  ) : await query<EventRecord>(
    'insert into attendance_app.events (title,description,start_time,end_time,location,organizer,' +
    'target_department,target_course,target_year_level,attendance_mode,require_sign_in,created_by) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) returning *',
    [...values, body.require_sign_in ?? true, user.id],
  );
  return { event: found(result, 'Event not found.') };
}

export async function issueEventCode(params, user) {
  const event = await requireVisibleEvent(id(params.get('eventId'), 'event ID'), user);
  if (event.attendance_mode !== 'event_qr') fail(409, 'Enable student scanning for this event first.');
  return { ...createEventQrLink(event.id), action: event.attendance_qr_action };
}

export async function setEventQrAction(eventId: unknown, value: unknown) {
  const eventKey = id(eventId, 'event ID');
  const action = choice(value, 'attendance action', ['check_in', 'check_out']) as EventScanAction;
  const event = found(await query<{ attendance_qr_action: EventScanAction }>(
    `update attendance_app.events set attendance_qr_action=$2, updated_at=${now}
      where id=$1 and attendance_mode='event_qr' returning attendance_qr_action`,
    [eventKey, action],
  ), 'Event QR not found.');
  return { action: event.attendance_qr_action };
}

export function createEventQrLink(eventId: string) {
  const code = createEventCode(eventId);
  if (!code) fail(503, 'Attendance QR signing is unavailable.');
  const path = eventAttendancePath(code);
  const configuredOrigin = process.env.ATTENDANCE_QR_ORIGIN?.trim();
  if (!configuredOrigin) return { code, url: path };

  let base: URL;
  try {
    base = new URL(configuredOrigin);
  } catch {
    fail(503, 'The event QR address is invalid.');
  }
  if (!['http:', 'https:'].includes(base.protocol) || base.username || base.password ||
    base.pathname !== '/' || base.search || base.hash) {
    fail(503, 'The event QR address must be an HTTP or HTTPS origin.');
  }
  return { code, url: new URL(path, base.origin).href };
}

export async function setAttendanceOpen(eventId: string, open: boolean) {
  const eventKey = id(eventId, 'event ID');
  if (typeof open !== 'boolean') fail(400, 'Choose whether attendance should be open or closed.');
  return transaction(async run => {
    const event = found(await run<EventRecord & { attendance_closed: boolean }>(
      `select *, ${eventAttendanceClosed} as attendance_closed from attendance_app.events where id=$1 for update`, [eventKey]), 'Event not found.');
    if (open) {
      if (!event.is_active) fail(409, 'Enable the event before opening attendance.');
      if (event.attendance_closed) fail(409, eventAttendanceClosedMessage);
      if (event.attendance_mode === 'event_qr') await requireEventVenue(event.location, run, true);
    }
    const result = await run<EventRecord>(`update attendance_app.events set attendance_is_open=$2,
      attendance_opened_at=case when $2 then coalesce(attendance_opened_at, ${now}) else attendance_opened_at end,
      updated_at=${now} where id=$1 returning *`, [eventKey, open]);
    return { event: found(result, 'Event not found.') };
  });
}

export async function deleteEvent(body) {
  found(await query('delete from attendance_app.events where id=$1 returning id', [id(body.id, 'event ID')]), 'Event not found.');
  return {};
}

export async function analytics(params) {
  const status = "case when e.start_time > " + now + " then 'upcoming' when e.end_time < " + now +
    " then 'completed' when e.is_active then 'active' else 'inactive' end";
  const dates = ['today', 'week', 'month', 'quarter', 'year'];
  const filters = [];
  const values = [];
  const range = params.get('date_filter');
  if (dates.includes(range)) {
    values.push(range === 'today' ? 'day' : range);
    filters.push('date_trunc($' + values.length + ', e.start_time)=date_trunc($' + values.length + ', ' + now + ')');
  }
  const category = params.get('status_filter');
  if (['active', 'completed', 'upcoming', 'inactive'].includes(category)) {
    values.push(category);
    filters.push('(' + status + ')=$' + values.length);
  }
  const where = filters.length ? ' where ' + filters.join(' and ') : '';
  const sorting = { title: 'e.title', attendance: 'total_attendees desc', location: 'e.location' };
  const sort = params.get('sort_by');
  const order = Object.hasOwn(sorting, sort) ? sorting[sort] : 'e.start_time desc';
  const limit = Math.min(500, Math.max(1, Number.parseInt(params.get('limit'), 10) || 100));
  const offset = Math.min(1000000, Math.max(0, Number.parseInt(params.get('offset'), 10) || 0));
  values.push(limit, offset);
  const [records, summary, attendance] = await Promise.all([
    query<EventAnalyticsRow>('select e.*, ' + status + ' as status, count(a.id)::int as total_attendees, ' +
      "count(*) filter (where a.status='present')::int as present_count, count(*) filter (where a.status='late')::int as late_count, " +
      "count(*) filter (where a.status='absent')::int as absent_count, count(*) filter (where a.status='left_early')::int as left_early_count " +
      'from attendance_app.events e left join attendance_app.attendance a on a.event_id=e.id' + where +
      ' group by e.id order by ' + order + ', e.id limit $' + (values.length - 1) + ' offset $' + values.length, values),
    query<{ total_events: number; upcoming_events: number; active_events: number; completed_events: number }>('select count(*)::int as total_events, ' +
      "count(*) filter (where status='upcoming')::int as upcoming_events, " +
      "count(*) filter (where status='active')::int as active_events, " +
      "count(*) filter (where status='completed')::int as completed_events " +
      'from (select ' + status + ' as status from attendance_app.events e) events'),
    query<{ total_records: number; total_present: number; total_late: number; total_absent: number; total_left_early: number }>(
      "select count(*)::int as total_records, count(*) filter (where status='present')::int as total_present, " +
      "count(*) filter (where status='late')::int as total_late, count(*) filter (where status='absent')::int as total_absent, " +
      "count(*) filter (where status='left_early')::int as total_left_early from attendance_app.attendance"),
  ]);
  const events = records.rows.map(event => ({
    ...event, attendance_rate: event.total_attendees ?
      Math.round((event.present_count + event.late_count) * 1000 / event.total_attendees) / 10 : 0,
  }));
  return { events, summary: summary.rows[0], attendance_stats: attendance.rows[0] };
}

export async function monthlyEventCounts() {
  const { rows } = await query<{ month: string; count: number }>(`
    select to_char(months.month, 'YYYY-MM') as month, count(e.id)::int as count
    from generate_series(date_trunc('month', ${now}) - interval '5 months',
      date_trunc('month', ${now}), interval '1 month') as months(month)
    left join attendance_app.events e on e.start_time >= months.month and e.start_time < months.month + interval '1 month'
    group by months.month order by months.month`);
  return rows;
}

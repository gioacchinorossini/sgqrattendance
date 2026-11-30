import { query } from '../db.mts';
import { choice, date, eligible, fail, found, id, now, text } from './shared';
import { createEventCode } from '../session';
import { eventAttendancePath } from '../event-attendance-link';
import { requireEventVenue } from './event-venue';

export async function listEvents(user) {
  const { rows } = await query('select * from attendance_app.events order by start_time desc, id desc');
  return { events: user.role === 'student' ? rows.filter(event => event.is_active && eligible(event, user)) : rows };
}

export async function requireVisibleEvent(eventId, user, run = query) {
  const event = found(await run('select * from attendance_app.events where id=$1', [eventId]), 'Event not found.');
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
  const values = [
    text(body.title, 'title', 200, { required: true }), text(body.description, 'description', 20000, optional), start, end,
    text(body.location, 'location', 200, optional), text(body.organizer, 'organizer', 200, optional),
    text(body.target_department, 'target department', 100, optional), text(body.target_course, 'target course', 100, optional),
    text(body.target_year_level, 'target year', 50, optional),
    body.attendance_mode === undefined && editing ? null :
      choice(body.attendance_mode ?? 'staff_scan', 'attendance mode', ['staff_scan', 'event_qr']),
  ];
  const result = editing ? await query(
    'update attendance_app.events set title=$1, description=$2, start_time=$3, end_time=$4, location=$5, organizer=$6, ' +
    'target_department=$7, target_course=$8, target_year_level=$9, attendance_mode=coalesce($10,attendance_mode), ' +
    'require_sign_in=coalesce($11,require_sign_in), is_active=$12, updated_at=' + now + ' where id=$13 returning *',
    [...values, body.require_sign_in ?? null, body.is_active !== false, id(body.id, 'event ID')],
  ) : await query(
    'insert into attendance_app.events (title,description,start_time,end_time,location,organizer,' +
    'target_department,target_course,target_year_level,attendance_mode,require_sign_in,created_by) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) returning *',
    [...values, body.require_sign_in ?? true, user.id],
  );
  return { event: found(result, 'Event not found.') };
}

export async function issueEventCode(params, user) {
  const event = await requireVisibleEvent(id(params.get('eventId'), 'event ID'), user);
  if (!event.is_active || event.attendance_mode !== 'event_qr') fail(409, 'Enable student scanning for this event first.');
  const action = choice(params.get('action'), 'attendance action', ['check_in', 'check_out']) as 'check_in' | 'check_out';
  await requireEventVenue(event.location);
  const code = createEventCode(event.id, action);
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
    query('select e.*, ' + status + ' as status, count(a.id)::int as total_attendees, ' +
      "count(*) filter (where a.status='present')::int as present_count, count(*) filter (where a.status='late')::int as late_count, " +
      "count(*) filter (where a.status='absent')::int as absent_count, count(*) filter (where a.status='left_early')::int as left_early_count " +
      'from attendance_app.events e left join attendance_app.attendance a on a.event_id=e.id' + where +
      ' group by e.id order by ' + order + ', e.id limit $' + (values.length - 1) + ' offset $' + values.length, values),
    query('select count(*)::int as total_events, ' +
      "count(*) filter (where status='upcoming')::int as upcoming_events, " +
      "count(*) filter (where status='active')::int as active_events, " +
      "count(*) filter (where status='completed')::int as completed_events " +
      'from (select ' + status + ' as status from attendance_app.events e) events'),
    query("select count(*)::int as total_records, count(*) filter (where status='present')::int as total_present, " +
      "count(*) filter (where status='late')::int as total_late, count(*) filter (where status='absent')::int as total_absent, " +
      "count(*) filter (where status='left_early')::int as total_left_early from attendance_app.attendance"),
  ]);
  const events = records.rows.map(event => ({
    ...event, attendance_rate: event.total_attendees ?
      Math.round((event.present_count + event.late_count) * 1000 / event.total_attendees) / 10 : 0,
  }));
  return { events, summary: summary.rows[0], attendance_stats: attendance.rows[0] };
}

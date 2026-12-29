import { query, transaction, type DbQuery } from '../db.mts';
import { readEventCode, type EventScanAction } from '../session';
import { choice, eligible, fail, found, id, now, text } from './shared';
import { verifyEventRadius } from './event-venue';
import { eventAttendanceClosed, eventAttendanceClosedMessage, eventAttendanceNotOpenMessage, type EventRecord } from './events';
import { departmentForCourse, empires, matchesCourse, normalizeCourse, normalizeDepartment, studentOption, years } from '../student-options';

const attendanceCourse = "coalesce(nullif(trim(a.recorded_course),''),nullif(trim(a.guest_course),''),nullif(trim(u.course),''))";
const selection = 'select a.id, a.event_id as "eventId", a.user_id as "studentId", coalesce(u.name,a.student_name) as "studentName", ' +
  `coalesce(u.student_id,a.guest_student_id) as "studentNumber", u.department, ${attendanceCourse} as course, ` +
  `coalesce(nullif(trim(a.recorded_year_level),''),nullif(trim(u.year_level),'')) as "yearLevel", u.gender, a.section, a.check_in_time as "checkInTime", ` +
  'a.check_out_time as "checkOutTime", a.status, a.notes, e.title as "eventTitle", ' +
  'e.start_time as "eventStartTime", e.end_time as "eventEndTime", e.location ' +
  'from attendance_app.attendance a left join attendance_app.users u on u.id=a.user_id join attendance_app.events e on e.id=a.event_id';
const statuses = ['present', 'late', 'absent', 'left_early'];

export type AttendanceRecord = {
  id: string; eventId: string; studentId: string | null; studentName: string | null; studentNumber: string | null;
  email?: string | null; department: string | null; course: string | null; yearLevel: string | null; gender: string | null;
  section: string | null; checkInTime: string | null; checkOutTime: string | null; status: string; notes: string | null;
  eventTitle: string; eventStartTime: string; eventEndTime: string; location: string | null;
};

function attendanceOptions(row: AttendanceRecord): AttendanceRecord {
  return {
    ...row,
    course: normalizeCourse(row.course) ?? (row.course?.trim() || null),
    department: departmentForCourse(row.course) ?? normalizeDepartment(row.department) ?? null,
    yearLevel: studentOption(row.yearLevel, years) ?? (row.yearLevel?.trim() || null),
  };
}

export async function dashboardOverview() {
  const [totals, breakdown] = await Promise.all([
    query<{ records: number; today: number }>('select count(*)::int as records, count(*) filter (where check_in_time >= (' + now +
      ')::date and check_in_time < (' + now + ')::date + 1)::int as today from attendance_app.attendance'),
    query<{ course: string | null; department: string | null; students: number; today: number }>(`select u.course, u.department,
      count(*)::int as students, coalesce(sum(today.check_ins), 0)::int as today
      from attendance_app.users u
      left join (select user_id, count(*) as check_ins from attendance_app.attendance
        where check_in_time >= (${now})::date and check_in_time < (${now})::date + 1 group by user_id) today on today.user_id=u.id
      where u.role='student' group by u.course,u.department`),
  ]);
  const departments = new Map<string, { department: string; students: number; today: number }>();
  for (const row of breakdown.rows) {
    const department = departmentForCourse(row.course) ?? normalizeDepartment(row.department) ?? 'Unassigned';
    const count = departments.get(department) ?? { department, students: 0, today: 0 };
    count.students += row.students;
    count.today += row.today;
    departments.set(department, count);
  }
  return { totals: totals.rows[0], departments: [...departments.values()].sort((a, b) => a.department.localeCompare(b.department)) };
}

export async function dashboardActivity() {
  const [recent, upcoming, recentEvents] = await Promise.all([
    listAttendance('recent', new URLSearchParams({ limit: '200' })),
    query<{ id: string; title: string; start_time: string; end_time: string; location: string | null;
      target_department: string | null; target_course: string | null; target_year_level: string | null }>(`
      select id, title, start_time, end_time, location, target_department, target_course, target_year_level
      from attendance_app.events where start_time > ${now}
      order by start_time, id limit 5`),
    query<{ id: string; title: string; start_time: string; end_time: string; event_status: 'ongoing' | 'completed';
      attended: number; total_users: number }>(`
      with candidates as (
        (select id, title, start_time, end_time, 'ongoing' as event_status
         from attendance_app.events where is_active and start_time <= ${now} and end_time >= ${now}
         order by start_time desc, id desc limit 5)
        union all
        (select id, title, start_time, end_time, 'completed' as event_status
         from attendance_app.events where end_time < ${now}
         order by start_time desc, id desc limit 5)
      )
      select c.*, count(a.id)::int as attended, (select count(*)::int from attendance_app.users) as total_users
      from candidates c left join attendance_app.attendance a on a.event_id=c.id and a.status in ('present','late')
      group by c.id,c.title,c.start_time,c.end_time,c.event_status
      order by c.event_status desc,c.start_time desc,c.id desc`),
  ]);
  return { attendance: recent.attendances, upcoming: upcoming.rows, recentEvents: recentEvents.rows };
}

async function attendanceById(run: DbQuery, recordId: string) {
  const record = found(await run<AttendanceRecord>(selection + ' where a.id=$1', [recordId]), 'Attendance record not found.');
  return attendanceOptions(record);
}

export async function listAttendance(kind: 'by_user' | 'by_event' | 'recent', params: URLSearchParams,
    user?: { id: string; role: string }, includeEmail = false) {
  const sort = ' order by coalesce(a.check_in_time, e.start_time) desc, a.id desc';
  let filter = '';
  const values = [];
  if (kind === 'by_user') {
    if (!user) fail(401, 'Sign in to continue.');
    const selected = user.role === 'admin' ? params.get('userId') : null;
    values.push(selected ? id(selected, 'user ID') : user.id);
    filter = ' where a.user_id=$1';
  }
  if (kind === 'by_event') {
    values.push(id(params.get('eventId'), 'event ID'));
    filter = ' where a.event_id=$1';
  }
  const limit = kind === 'by_event' ? '' : ' limit $' + (values.push(Math.min(
    kind === 'by_user' ? 1000 : 500, Math.max(1, Number.parseInt(params.get('limit'), 10) || (kind === 'by_user' ? 500 : 200)),
  )));
  const columns = includeEmail ? selection.replace('select ', 'select u.email, ') : selection;
  const { rows } = await query<AttendanceRecord>(columns + filter + sort + limit, values);
  return { attendances: rows.map(attendanceOptions) };
}

const scanStudents = 'select id, student_id, name, department, course, year_level as "yearLevel" ' +
  "from attendance_app.users where role='student' ";

async function studentForScan(run, input, lock = false) {
  const value = text(String(input ?? ''), 'student ID', 50, { required: true });
  const numeric = /^[1-9]\d{0,18}$/.test(value) && BigInt(value) <= 9223372036854775807n ? value : null;
  return found(await run(
    scanStudents +
    'and (id=$1 or lower(student_id)=lower($2)) order by (id=$1) desc nulls last limit 1' + (lock ? ' for update' : ''),
    [numeric, value],
  ), 'Student not found.');
}

function parseScan(value) {
  try {
    if (typeof value !== 'string' || value.length > 512 || !/^[A-Za-z0-9+/]+={0,2}$/.test(value)) throw new Error();
    const code = JSON.parse(Buffer.from(value, 'base64').toString('utf8'));
    if (!code || !['string', 'number'].includes(typeof code.studentId)) throw new Error();
    return code;
  } catch {
    return fail(400, 'Invalid attendance QR code.');
  }
}

export async function markAttendance(body) {
  const eventId = id(body.eventId, 'event ID');
  const code = parseScan(body.qrCodeData);
  if (code.eventId != null && id(code.eventId, 'QR event ID') !== eventId) fail(400, 'This QR code belongs to another event.');
  return recordAttendance(eventId, body.studentId, code);
}

export async function scanEventCode(body, user: { id: string; role: string } | null) {
  if (user && user.role !== 'student') fail(403, 'Sign in as a student to scan this QR code.');
  const code = readEventCode(body.code);
  if (!code) fail(400, 'This attendance QR code is invalid. Ask event staff for the event QR code.');
  if (id(body.eventId, 'event ID') !== code.eventId) fail(400, 'This QR code belongs to another event.');
  const requestedAction = body.action == null ? undefined :
    choice(body.action, 'attendance action', ['check_in', 'check_out']) as EventScanAction;
  const course = studentOption(body.course, empires) ?? normalizeCourse(body.course);
  const yearLevel = studentOption(body.yearLevel, years);
  if (!course) fail(400, 'Choose an empire from the list.');
  if (!yearLevel) fail(400, 'Choose a year level from the list.');
  const section = typeof body.section === 'string' ? body.section.trim() : '';
  if (!/^[a-z]$/i.test(section)) fail(400, 'Enter one letter from A to Z for the section.');
  const details = {
    requestedAction,
    studentId: text(body.studentId, 'student ID', 50, { required: true }),
    name: text(body.name, 'name', 100, { required: true }),
    course,
    yearLevel,
    section: section.toUpperCase(),
    position: { latitude: body.latitude, longitude: body.longitude },
  };
  return recordAttendance(code.eventId, user?.id, code, details);
}

type StudentScanDetails = {
  requestedAction?: EventScanAction;
  studentId: string;
  name: string;
  course: string;
  yearLevel: string;
  section: string;
  position: { latitude: unknown; longitude: unknown };
};

async function guestStudentForScan(run: DbQuery, schoolId: string) {
  const { rows: [student] } = await run(scanStudents + 'and lower(student_id)=lower($1) for update', [schoolId]);
  return student;
}

async function recordAttendance(eventId, studentId, code, details?: StudentScanDetails) {
  return transaction(async run => {
    const event = found(await run<EventRecord & { attendance_closed: boolean }>(
      `select *, ${eventAttendanceClosed} as attendance_closed from attendance_app.events where id=$1 and is_active for share`, [eventId]), 'Event not found.');
    const mode = details ? 'event_qr' : 'staff_scan';
    if (event.attendance_mode !== mode) fail(409, details ? 'This event uses staff scanning.' : 'Students scan the event QR for this event.');
    if (event.attendance_closed) fail(409, eventAttendanceClosedMessage);
    if (!event.attendance_is_open) fail(409, eventAttendanceNotOpenMessage);
    const expectedAction = details ? event.attendance_qr_action : undefined;
    if (details?.requestedAction && details.requestedAction !== expectedAction) {
      fail(409, 'Attendance switched between check-in and check-out. Reload this page to continue.');
    }
    const guest = details && studentId == null;
    if (guest && event.require_sign_in !== false) fail(401, 'This event requires student sign-in. Reload this page to sign in.');
    const student = guest ? await guestStudentForScan(run, details.studentId) : await studentForScan(run, studentId, true);
    const normalize = (value: string) => value.trim().replace(/\s+/g, ' ').toLowerCase();
    const rosterCourse = normalizeCourse(student?.course);
    const rosterYear = studentOption(student?.yearLevel, years);
    const isEmpire = empires.some(empire => empire === details?.course);
    if (details && student && (normalize(details.studentId) !== normalize(student.student_id) ||
        normalize(details.name) !== normalize(student.name) || (!isEmpire && rosterCourse && !matchesCourse(rosterCourse, details.course)) ||
        (rosterYear && details.yearLevel !== rosterYear))) {
      fail(400, guest ? 'This student ID is on the roster. Use the same name, course, and year level as your roster entry.'
        : 'Use the student ID, name, course, and year level from your signed-in account.');
    }
    if (!details && String(code.studentId) !== String(studentId) && (await studentForScan(run, code.studentId)).id !== student.id) {
      fail(400, 'The QR code belongs to another student.');
    }
    if (!student && (event.target_department?.trim() || event.target_year_level?.trim())) {
      fail(403, 'This event is restricted by department or year level. A matching roster record is needed to check your eligibility.');
    }
    if (!eligible(event, student ?? { course: details?.course })) {
      fail(403, 'This event is restricted to another audience.');
    }
    if (details) await verifyEventRadius(run, event.location, details.position);
    const participantId = student?.id ?? null;
    const guestId = details?.studentId ?? null;
    const recordedCourse = student ? details?.course ?? rosterCourse ?? null : null;
    const recordedYear = details?.yearLevel ?? rosterYear ?? null;
    const settings = await run("select setting_key, setting_value from attendance_app.system_settings where is_active " +
      "and setting_key in ('auto_status_detection','late_grace_period')");
    const config = Object.fromEntries(settings.rows.map(row => [row.setting_key, row.setting_value]));
    const auto = config.auto_status_detection === 'true';
    const minutes = Number.parseInt(config.late_grace_period, 10);
    const grace = Number.isInteger(minutes) && minutes >= 0 && minutes <= 120 ? minutes : 15;
    const detectLate = mode === 'staff_scan' && (auto || Boolean(event.attendance_opened_at));
    const { rows: [existing] } = await run('select id, check_in_time, check_out_time, guest_student_id, student_name, guest_course, recorded_course, recorded_year_level ' +
      'from attendance_app.attendance where event_id=$2 and (user_id=$1 or lower(guest_student_id)=lower($3)) ' +
      'order by (user_id=$1) desc nulls last limit 1 for update', [participantId, eventId, guestId]);
    if (expectedAction === 'check_in' && existing) fail(409, 'You already have an attendance record for this event.');
    if (expectedAction === 'check_out' && !existing?.check_in_time) fail(409, 'Check in before checking out.');
    const checkInYear = studentOption(existing?.recorded_year_level, years);
    if (expectedAction === 'check_out' && existing?.guest_student_id && details &&
        (normalize(details.name) !== normalize(existing.student_name) || !matchesCourse(existing.recorded_course ?? existing.guest_course, details.course) ||
        (checkInYear && details.yearLevel !== checkInYear))) {
      fail(400, 'Use the same name, empire, and year level you entered at check-in.');
    }
    if (existing && (!existing.check_in_time || existing.check_out_time)) fail(409, 'Attendance is already closed for this student.');
    const { rows: [record] } = existing ? await run(
      'update attendance_app.attendance set check_out_time=' + now + ', updated_at=' + now + ', section=coalesce($4,section)' +
      ', recorded_course=coalesce(recorded_course,$5), recorded_year_level=coalesce(recorded_year_level,$6)' +
      ", status=case when status='late' then status when $2::boolean and " + now + " < $3::timestamp then 'left_early' else 'present' end where id=$1 returning id",
      [existing.id, auto, event.end_time, details?.section ?? null, recordedCourse, recordedYear],
    ) : await run('insert into attendance_app.attendance (user_id,event_id,check_in_time,status,section,guest_student_id,student_name,guest_course,recorded_course,recorded_year_level) ' +
      'values ($1,$2,' + now + ",case when $3::boolean and " + now + " > $4::timestamp + $5::int * interval '1 minute' " +
      "then 'late' else 'present' end,$6,$7,$8,$9,$10,$11) on conflict do nothing returning id",
      [participantId, eventId, detectLate, event.attendance_opened_at ?? event.start_time, grace, details?.section ?? null,
        student ? null : guestId, student ? null : details?.name, student ? null : details?.course, recordedCourse, recordedYear],
    );
    if (!record) fail(409, 'An attendance record already exists for this student and event.');
    return { action: existing ? 'check_out' : 'check_in', attendance: await attendanceById(run, record.id) };
  });
}

export async function markAbsent(body) {
  const eventId = id(body.eventId, 'event ID');
  return transaction(async run => {
    const event = found(await run('select *, end_time < ' + now +
      ' as ended from attendance_app.events where id=$1 for update', [eventId]), 'Event not found.');
    if (!event.ended) fail(409, 'Event has not ended yet.');
    const restricted = [event.target_department, event.target_course, event.target_year_level].some(value => value?.trim());
    const eligibleIds = restricted ? (await run(scanStudents)).rows.filter(student => eligible(event, student)).map(student => student.id) : null;
    const { rowCount: inserted } = await run(
      'insert into attendance_app.attendance (user_id,event_id,status,notes) ' +
      "select id,$1,'absent','Auto-marked absent' from attendance_app.users where role='student' " +
      'and not exists (select 1 from attendance_app.attendance a where a.event_id=$1 and lower(a.guest_student_id)=lower(users.student_id)) ' +
      'and ($2::bigint[] is null or id=any($2)) on conflict (user_id,event_id) do nothing',
      [eventId, eligibleIds],
    );
    return { eventId, inserted, message: inserted ? 'Absent records created.' : 'No new absences to mark.' };
  });
}

export async function updateAttendance(body, user) {
  const recordId = id(body.id, 'attendance ID');
  const status = choice(body.status, 'attendance status', statuses);
  const notes = text(body.notes, 'notes', 20000, { nullable: true });
  const course = normalizeCourse(body.course);
  const yearLevel = studentOption(body.yearLevel, years);
  if (body.course && !course) fail(400, 'Choose a course from the list.');
  if (body.yearLevel && !yearLevel) fail(400, 'Choose a year level from the list.');
  return transaction(async run => {
    const current = found(await run('select status from attendance_app.attendance where id=$1 for update',
      [recordId]), 'Attendance record not found.');
    await run('update attendance_app.attendance set status=$1,notes=$2,recorded_course=coalesce($4,recorded_course),' +
      'recorded_year_level=coalesce($5,recorded_year_level),updated_at=' + now + ' where id=$3', [status, notes, recordId, course ?? null, yearLevel ?? null]);
    await run('insert into attendance_app.attendance_log (attendance_id,old_status,new_status,notes,changed_by) ' +
      'values ($1,$2,$3,$4,$5)', [recordId, current.status, status, notes, user.id]);
    return { attendance: await attendanceById(run, recordId) };
  });
}

export async function deleteAttendance(body) {
  found(await query('delete from attendance_app.attendance where id=$1 returning id',
    [id(body.attendanceId, 'attendance ID')]), 'Attendance record not found.');
  return {};
}

export async function departmentCounts(params) {
  const eventId = id(params.get('eventId') ?? params.get('event_id'), 'event ID');
  const { rows } = await query<{ course: string | null; department: string | null; attended: number }>(
    `select ${attendanceCourse} as course, u.department, count(*)::int as attended ` +
    "from attendance_app.attendance a left join attendance_app.users u on u.id=a.user_id where a.event_id=$1 and a.status<>'absent' " +
    'group by 1,2', [eventId]);
  const counts = new Map<string, number>();
  for (const row of rows) {
    const department = departmentForCourse(row.course) ?? normalizeDepartment(row.department) ?? 'Unknown';
    counts.set(department, (counts.get(department) ?? 0) + row.attended);
  }
  const data = [...counts].map(([department, attended]) => ({ department, attended }))
    .sort((a, b) => b.attended - a.attended || a.department.localeCompare(b.department));
  return { eventId, data };
}

export type ApiQuery = ConstructorParameters<typeof URLSearchParams>[0];

export async function api<T = any>(path: string, body?: unknown, query?: ApiQuery): Promise<T> {
  const search = query ? '?' + new URLSearchParams(query) : '';
  const response = await fetch('/api/' + path + search, body === undefined ? {} : {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (response.status === 401 && path !== 'login' && path !== 'admin_login') {
    window.location.assign('/');
    throw new Error('Your session has expired.');
  }
  const data = await response.json();
  if (!response.ok || data.success === false) throw new Error(data.message || 'Request failed.');
  return data;
}

export const departments = ['BED', 'CASE', 'CABECS', 'COE', 'CHAP'];
export const courses = ['BSA', 'BSAIS', 'BSBA-MM', 'BSIT', 'BSTMG', 'BSHM', 'BSPsych',
  'BEEd', 'BSEd', 'BCAEd', 'BPEd', 'TCP', 'BSCE', 'BSCHE', 'BSME', 'BSN', 'BSMT', 'BSP'];
export const years = ['1st Year', '2nd Year', '3rd Year', '4th Year', '5th Year', 'Graduate'];
export const genders = ['male', 'female', 'other', 'prefer_not_to_say'];
export const statuses = ['present', 'late', 'absent', 'left_early'];

export function attendanceStudentKey(record: { studentId: string | null; studentNumber: string | null }) {
  return record.studentId == null ? 'guest:' + (record.studentNumber ?? '').toLowerCase() : String(record.studentId);
}

export function label(value) {
  return String(value ?? '').replaceAll('_', ' ').replace(/^./, char => char.toUpperCase());
}

export function campusDate(value) {
  if (!value) return null;
  const iso = value.replace(' ', 'T');
  return new Date(iso.length === 10 ? iso + 'T00:00:00+08:00' :
    /(?:Z|[+-]\d\d:\d\d)$/.test(iso) ? iso : iso + '+08:00');
}

export function dateText(value, withTime = true) {
  const date = campusDate(value);
  if (!date || Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en', {
    dateStyle: 'medium', ...(withTime && { timeStyle: 'short' }), timeZone: 'Asia/Manila',
  }).format(date);
}

export function eventStatus(event) {
  if (!event.is_active) return 'Inactive';
  if (campusDate(event.end_time)?.getTime() <= Date.now()) return 'Completed';
  return campusDate(event.start_time)?.getTime() > Date.now() ? 'Upcoming' : 'In progress';
}

export function downloadCsv(name, headers, rows) {
  const format = value => {
    let text = String(value ?? '');
    if (/^[=+\-@\t\r\n]/.test(text)) text = "'" + text;
    return '"' + text.replaceAll('"', '""') + '"';
  };
  const csv = [headers, ...rows].map(row => row.map(format).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name + '.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

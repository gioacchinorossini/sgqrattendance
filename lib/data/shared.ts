import { departmentForCourse, matchesCourse, normalizeDepartment } from '../student-options';

export const now = "timezone('Asia/Manila', now())";

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function fail(status: number, message: string): never {
  throw new ApiError(status, message);
}

export function text(value, field, limit, { required = false, nullable = false } = {}) {
  const result = typeof value === 'string' ? value.trim() : '';
  if ((required && !result) || result.length > limit || result.includes('\0')) fail(400, 'Invalid ' + field + '.');
  return nullable && !result ? null : result;
}

export function id(value, field = 'ID') {
  if (typeof value !== 'string' && !Number.isSafeInteger(value)) fail(400, 'Invalid ' + field + '.');
  const valueText = String(value);
  if (!/^[1-9]\d{0,18}$/.test(valueText) || BigInt(valueText) > 9223372036854775807n) {
    fail(400, 'Invalid ' + field + '.');
  }
  return valueText;
}

export function choice(value, field, allowed) {
  if (!allowed.includes(value)) fail(400, 'Invalid ' + field + '.');
  return value;
}

export function date(value, field, timeRequired = false) {
  if (typeof value !== 'string') fail(400, 'Invalid ' + field + '.');
  const normalized = timeRequired ? value.replace('T', ' ') : value;
  const match = normalized.match(timeRequired ?
    /^(\d{4}-\d\d-\d\d) ([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/ : /^(\d{4}-\d\d-\d\d)$/);
  const day = match && new Date(match[1] + 'T00:00:00Z');
  if (!day || Number.isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== match[1] || match[1].startsWith('0000')) {
    fail(400, 'Invalid ' + field + '.');
  }
  return timeRequired ? match[1] + ' ' + match[2] + ':' + match[3] + ':' + (match[4] ?? '00') : match[1];
}

export function eligible(event, user) {
  const same = (target, value) => !target?.trim() || target.trim().toLowerCase() === value?.trim().toLowerCase();
  return same(normalizeDepartment(event.target_department), departmentForCourse(user.course) ?? normalizeDepartment(user.department)) &&
    (!event.target_course?.trim() || matchesCourse(event.target_course, user.course)) && same(event.target_year_level, user.yearLevel);
}

export function found(result, message) {
  const row = result.rows[0];
  if (!row) fail(404, message);
  return row;
}


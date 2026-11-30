import bcrypt from 'bcryptjs';
import { query } from '../db.mts';
import { choice, date, fail, found, id, now, text } from './shared';
import { departmentForCourse, normalizeCourse, normalizeDepartment, studentOption, years } from '../student-options';

const columns = 'id, name, email, student_id, year_level, department, course, gender, birthdate, role, created_at, updated_at';
const roles = ['student', 'officer', 'admin'];
const genders = ['male', 'female', 'other', 'prefer_not_to_say'];
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const fallbackHash = '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy';

export type Role = 'student' | 'officer' | 'admin';

export type UserRow = {
  id: string;
  name: string;
  email: string;
  student_id: string;
  year_level: string | null;
  department: string | null;
  course: string;
  gender: string | null;
  birthdate: string | null;
  role: Role;
  created_at: string;
  updated_at: string | null;
};

function rosterOptions(row: UserRow): UserRow {
  return {
    ...row,
    course: normalizeCourse(row.course) ?? row.course,
    department: departmentForCourse(row.course) ?? normalizeDepartment(row.department) ?? null,
    year_level: studentOption(row.year_level, years) ?? row.year_level,
  };
}

function profile(row: UserRow | undefined) {
  if (!row) return null;
  const { student_id, year_level, created_at, updated_at, ...user } = rosterOptions(row);
  return { ...user, studentId: student_id, yearLevel: year_level, createdAt: created_at, updatedAt: updated_at ?? created_at };
}

export async function currentUser(userId: string, verifyAdminSession: (passwordHash: string) => boolean) {
  const { rows: [row] } = await query<UserRow & { password_hash: string }>(
    'select ' + columns + ', password_hash from attendance_app.users where id=$1', [userId]);
  if (!row || (row.role === 'admin' && !verifyAdminSession(row.password_hash))) return null;
  const { password_hash, ...user } = row;
  return profile(user);
}

export async function login(body) {
  const loginName = text(body.email, 'username or email', 150, { required: true });
  const isUsername = /^[a-z0-9][a-z0-9._-]*$/i.test(loginName);
  const email = isUsername ? `${loginName}@localhost.invalid` : loginName;
  const password = body.password;
  if (!emailPattern.test(email) || typeof password !== 'string' || !password || password.length > 1024) {
    fail(400, 'Enter a valid username or email and password.');
  }
  const { rows: [row] } = await query<UserRow & { password_hash: string }>(
    'select ' + columns + ', password_hash from attendance_app.users where lower(email)=lower($1)', [email]);
  const valid = await bcrypt.compare(password, (row?.password_hash ?? fallbackHash).replace(/^\$2y\$/, '$2b$'));
  if (!row || !valid || (isUsername && row.role !== 'admin')) fail(401, 'Invalid credentials.');
  const { password_hash, ...user } = row;
  return { user: profile(user), adminPasswordHash: row.role === 'admin' ? password_hash : undefined };
}

export async function changeAdminPassword(userId: string, current: unknown, next: unknown, confirmation: unknown) {
  if (typeof current !== 'string' || !current || current.length > 1024) {
    fail(400, 'Enter your current password.');
  }
  if (typeof next !== 'string' || bcrypt.truncates(next) || Array.from(next).length < 15 || next.includes('\0')) {
    fail(400, 'Use at least 15 characters and no more than 72 bytes for the new password.');
  }
  if (next !== confirmation) fail(400, 'The new passwords must match.');

  const { rows: [admin] } = await query<{ password_hash: string }>(
    "select password_hash from attendance_app.users where id=$1 and role='admin'", [userId]);
  if (!admin) fail(403, 'Administrator privileges required.');
  const currentHash = admin.password_hash.replace(/^\$2y\$/, '$2b$');
  if (!await bcrypt.compare(current, currentHash)) fail(400, 'The current password is incorrect.');
  if (await bcrypt.compare(next, currentHash)) fail(400, 'Choose a password different from your current password.');

  const hash = await bcrypt.hash(next, 12);
  const { rowCount } = await query(`update attendance_app.users set password_hash=$2, updated_at=${now}
    where id=$1 and role='admin' and password_hash=$3`, [userId, hash, admin.password_hash]);
  if (!rowCount) fail(409, 'Your account changed. Sign in again and retry.');
}

function userFields(body, registering) {
  const required = { required: true };
  const name = text(body.name, 'name', 100, required);
  const email = text(body.email, 'email address', 150, required).toLowerCase();
  const student = text(registering ? body.studentId : body.student_id, 'student ID', 50, required);
  const submittedYear = text(registering ? body.yearLevel : body.year_level, 'year level', 50);
  const submittedCourse = text(body.course, 'course', 100, { required: registering });
  const course = normalizeCourse(submittedCourse);
  const year = studentOption(submittedYear, years);
  const department = departmentForCourse(course) ?? normalizeDepartment(text(body.department, 'department', 100));
  const gender = registering || body.gender ? choice(body.gender, 'gender', genders) : null;
  const birthdate = registering || body.birthdate ? date(body.birthdate, 'birth date') : null;
  if (!emailPattern.test(email)) fail(400, 'Invalid email address.');
  if (registering) {
    if (!course) fail(400, 'Choose a course from the list.');
    if (!year) fail(400, 'Choose a year level from the list.');
    if (!email.endsWith('@csab.edu.ph')) fail(400, 'Email must be a csab.edu.ph address.');
    if (!/^[A-Za-z][A-Za-z .'-]*[A-Za-z]$/.test(name)) fail(400, 'Invalid name.');
    if (!/^\d{2}-\d{4}-\d{3}$/.test(student)) fail(400, 'Student ID must use the format NN-NNNN-NNN.');
  }
  return [name, email, student, year ?? submittedYear, department ?? null, course ?? submittedCourse, gender, birthdate];
}

export async function register(body, byAdmin = false) {
  const values = userFields(byAdmin ? { ...body, student_id: body.studentId } : body, !byAdmin);
  const role = byAdmin ? choice(body.role, 'role', roles) : 'student';
  const password = body.password;
  if (typeof password !== 'string' || password.length < 8 || bcrypt.truncates(password) ||
      !/[A-Za-z]/.test(password) || !/\d/.test(password) || password.includes('\0')) {
    fail(400, 'Use a password from 8 to 72 bytes with letters and numbers.');
  }
  const hash = await bcrypt.hash(password, 12);
  const { rows: [user] } = await query<UserRow>(
    'insert into attendance_app.users (name,email,student_id,year_level,department,course,gender,birthdate,password_hash,role) ' +
    'values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) returning ' + columns, [...values, hash, role],
  );
  return { user: profile(user) };
}

export async function listUsers() {
  const { rows } = await query<UserRow>('select ' + columns + ' from attendance_app.users order by name, id');
  return { users: rows.map(rosterOptions) };
}

export async function updateUser(body) {
  const values = userFields(body, false);
  const role = choice(body.role, 'role', roles);
  const user = found(await query<UserRow>(
    'update attendance_app.users set name=$1,email=$2,student_id=$3,year_level=$4,department=$5,course=$6,' +
    'gender=$7,birthdate=$8,role=$9,updated_at=' + now + ' where id=$10 returning ' + columns,
    [...values, role, id(body.id, 'user ID')],
  ), 'User not found.');
  return { user: rosterOptions(user) };
}

'use client';

import { useState } from 'react';
import { courses, dateText, departments, downloadCsv, genders, label, years } from '@/lib/client';
import type { UserRow } from '@/lib/data/users';
import { UserHistory, UserModal } from './UserModal';

const defaults = { department: '', year_level: '', role: '', course: '', gender: '', sort: 'name_asc' };
const roles = ['student', 'officer', 'admin'];
const sortable = { name: 'Name', created_at: 'Created', year_level: 'Year level', department: 'Department', course: 'Course', role: 'Role' };
const columns = ['Name', 'Student ID', 'Email', 'Year Level', 'Department', 'Course', 'Gender', 'Role', 'Created', 'Updated'];

function yearRank(value: string) {
  const index = years.indexOf(value);
  return index < 0 ? years.length : index;
}

export function Students({ initialUsers }: { initialUsers: UserRow[] }) {
  const [users, setUsers] = useState(initialUsers);
  const [filters, setFilters] = useState(defaults);
  const [overlay, setOverlay] = useState<{ kind: 'edit' | 'history'; user: UserRow | null } | null>(null);
  const [notice, setNotice] = useState('');
  const [order, direction] = filters.sort.split(/_(?=asc$|desc$)/);
  const shown = users.filter(user => (['department', 'year_level', 'role', 'course', 'gender'] as const).every(field =>
    !filters[field] || filters[field] === user[field])).sort((a, b) => {
    const left = a[order as keyof UserRow] ?? '';
    const right = b[order as keyof UserRow] ?? '';
    const comparison = order === 'year_level' ? yearRank(left) - yearRank(right) : left.localeCompare(right, 'en', { sensitivity: 'base' });
    return direction === 'desc' ? -comparison : comparison;
  });
  const active = [filters.role, filters.course, filters.gender, filters.sort !== 'name_asc'].filter(Boolean).length;

  function filter(key: keyof typeof filters, title: string, choices: [string, string][]) {
    return <label className="cabecs-filter-field"><span>{title}</span>
      <select className="form-select" aria-label={title} value={filters[key]} onChange={event => setFilters({ ...filters, [key]: event.target.value })}>
        {choices.map(([id, name]) => <option value={id} key={id}>{name}</option>)}
      </select>
    </label>;
  }
  function options(list: string[], all: string): [string, string][] {
    return [['', all], ...list.map<[string, string]>(value => [value, label(value)])];
  }

  return <div id="users" className="content-section">
    <header className="cabecs-page-heading">
      <h1>User Management</h1>
      <div className="cabecs-page-actions">
        <button type="button" className="btn btn-outline-secondary cabecs-export" disabled={!shown.length} onClick={() => downloadCsv('users_data', columns,
          shown.map(user => [user.name, user.student_id, user.email, user.year_level, user.department, user.course, user.gender, user.role, user.created_at, user.updated_at]),
        )}><i className="fas fa-download" aria-hidden="true" /> Export CSV</button>
        <button type="button" className="btn btn-primary" onClick={() => setOverlay({ kind: 'edit', user: null })}>
          <i className="fas fa-plus" aria-hidden="true" /> Add User
        </button>
      </div>
    </header>
    {notice && <p className="alert alert-success" role="status">{notice}</p>}
    <div className="cabecs-filters">
      <div className="cabecs-filter-row">
        {filter('department', 'Department', options(departments, 'All Departments'))}
        {filter('year_level', 'Year level', options(years, 'All Year Levels'))}
        <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setFilters(defaults)}>Clear filters</button>
      </div>
      <details className="cabecs-more-filters">
        <summary>More filters {active > 0 && <span className="cabecs-active-filters">{active} active</span>}</summary>
        <div className="cabecs-filter-row cabecs-filter-extra">
          {filter('role', 'Role', options(roles, 'All Roles'))}
          {filter('course', 'Course', options(courses, 'All Courses'))}
          {filter('gender', 'Gender', options(genders, 'All Genders'))}
          {filter('sort', 'Sort by', Object.entries(sortable).flatMap(([field, name]) => [
            [`${field}_asc`, `${name} — ${field === 'created_at' ? 'oldest first' : 'ascending'}`],
            [`${field}_desc`, `${name} — ${field === 'created_at' ? 'newest first' : 'descending'}`],
          ]))}
        </div>
      </details>
    </div>
    <div className="table-responsive cabecs-table-panel"><table className="table table-bordered" id="usersTable">
      <thead><tr>{[...columns, 'Actions'].map(column => <th scope="col" key={column}>{column}</th>)}</tr></thead>
      <tbody id="usersTableBody">
        {shown.map(user => <tr key={user.id}>
          <td>{user.name}</td><td>{user.student_id}</td><td>{user.email}</td><td>{user.year_level ?? '—'}</td>
          <td>{user.department ?? '—'}</td><td>{user.course || '—'}</td><td>{user.gender ? label(user.gender) : '—'}</td>
          <td><span className={`badge badge-${user.role === 'admin' ? 'danger' : 'info'}`}>{label(user.role)}</span></td>
          <td>{dateText(user.created_at)}</td><td>{user.updated_at ? dateText(user.updated_at) : 'Never'}</td>
          <td><div className="btn-group btn-group-sm">
            <button type="button" className="btn btn-outline-secondary" aria-label="View attendance history" onClick={() => setOverlay({ kind: 'history', user })}>
              <i className="fas fa-history" aria-hidden="true" />
            </button>
            <button type="button" className="btn btn-outline-primary" aria-label="Edit user" onClick={() => setOverlay({ kind: 'edit', user })}>
              <i className="fas fa-edit" aria-hidden="true" />
            </button>
          </div></td>
        </tr>)}
        {!shown.length && <tr><td colSpan={columns.length + 1}>No users found</td></tr>}
      </tbody>
    </table></div>
    {overlay?.kind === 'edit' && <UserModal user={overlay.user} onClose={() => setOverlay(null)} onSave={user => {
      setUsers(rows => rows.some(row => row.id === user.id) ? rows.map(row => row.id === user.id ? user : row) : [...rows, user]);
      setOverlay(null);
      setNotice('User saved.');
    }} />}
    {overlay?.kind === 'history' && overlay.user && <UserHistory user={overlay.user} onClose={() => setOverlay(null)} />}
  </div>;
}

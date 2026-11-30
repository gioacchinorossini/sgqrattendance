begin;

alter table attendance_app.events
  add column if not exists attendance_is_open boolean not null default true,
  add column if not exists attendance_opened_at timestamp;

alter table attendance_app.events alter column attendance_is_open set default false;

commit;

alter table attendance_app.events
  add column if not exists require_sign_in boolean not null default true;

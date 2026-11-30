alter table attendance_app.attendance
  add column if not exists section varchar(50);

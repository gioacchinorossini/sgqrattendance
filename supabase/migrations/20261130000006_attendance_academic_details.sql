alter table attendance_app.attendance
  add column if not exists recorded_course varchar(100),
  add column if not exists recorded_year_level varchar(50);

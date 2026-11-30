alter table attendance_app.events
  add column attendance_mode text not null default 'staff_scan'
  check (attendance_mode in ('staff_scan', 'event_qr'));

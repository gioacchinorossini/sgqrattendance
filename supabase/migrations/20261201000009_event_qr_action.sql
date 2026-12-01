begin;

alter table attendance_app.events
  add column if not exists attendance_qr_action text not null default 'check_in'
  check (attendance_qr_action in ('check_in', 'check_out'));

commit;

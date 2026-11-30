alter table attendance_app.attendance
  add column guest_student_id varchar(50),
  add column guest_course varchar(100),
  alter column user_id drop not null,
  add constraint attendance_guest_details check (
    user_id is not null or (guest_student_id is not null and student_name is not null and guest_course is not null)
  );

create unique index attendance_guest_per_event
  on attendance_app.attendance (event_id, lower(guest_student_id))
  where guest_student_id is not null;

begin;

create table if not exists attendance_app.attendance_background (
  singleton boolean primary key default true check (singleton),
  version text not null check (version ~ '^[0-9a-f]{64}$'),
  image bytea not null check (octet_length(image) between 1 and 5242880)
);

revoke all on attendance_app.attendance_background from public;

commit;

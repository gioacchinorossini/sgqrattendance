begin;

alter table attendance_app.locations
  add column latitude double precision,
  add column longitude double precision,
  add column radius_meters integer,
  add constraint locations_valid_gps check (
    num_nonnulls(latitude, longitude, radius_meters) = 0
    or (
      num_nonnulls(latitude, longitude, radius_meters) = 3
      and latitude between -90 and 90
      and longitude between -180 and 180
      and radius_meters > 0
    )
  );

commit;

import { query, type DbQuery } from '../db.mts';
import { fail } from './shared';

type Coordinates = { latitude: number; longitude: number };
export type EventVenue = Coordinates & { radius_meters: number };

export async function findEventVenue(name: string | null, run: DbQuery = query, lock = false) {
  if (!name?.trim()) return null;
  const { rows: [venue] } = await run<EventVenue>(
    'select latitude, longitude, radius_meters from attendance_app.locations ' +
    'where is_active and lower(name)=lower($1) and latitude is not null and longitude is not null and radius_meters>0' +
    (lock ? ' for share' : ''),
    [name.trim()],
  );
  return venue ?? null;
}

export async function requireEventVenue(name: string | null, run: DbQuery = query, lock = false) {
  const venue = await findEventVenue(name, run, lock);
  if (!venue) fail(409, 'The event needs a saved location with a GPS pin and radius. Ask event staff to set it up.');
  return venue;
}

function distanceMeters(start: Coordinates, end: Coordinates) {
  const radians = (degrees: number) => degrees * Math.PI / 180;
  const latDifference = radians(end.latitude - start.latitude);
  const lngDifference = radians(end.longitude - start.longitude);
  const haversine = Math.sin(latDifference / 2) ** 2 +
    Math.cos(radians(start.latitude)) * Math.cos(radians(end.latitude)) * Math.sin(lngDifference / 2) ** 2;
  return 2 * 6371008.8 * Math.asin(Math.sqrt(Math.min(1, haversine)));
}

export async function verifyEventRadius(run: DbQuery, name: string | null, position: {
  latitude: unknown;
  longitude: unknown;
}) {
  const { latitude, longitude } = position;
  if (typeof latitude !== 'number' || !Number.isFinite(latitude) || Math.abs(latitude) > 90 ||
      typeof longitude !== 'number' || !Number.isFinite(longitude) || Math.abs(longitude) > 180) {
    fail(400, 'Share your current location to record attendance.');
  }
  const venue = await requireEventVenue(name, run, true);
  if (distanceMeters(venue, { latitude, longitude }) > venue.radius_meters) {
    fail(403, `You are outside the event’s ${venue.radius_meters} m attendance radius. Move closer to the venue and try again.`);
  }
}

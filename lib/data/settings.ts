import { query, transaction } from '../db.mts';
import { choice, fail, found, id, now, text } from './shared';

function locationGps(body) {
  const values = [body.latitude, body.longitude, body.radius_meters];
  if (values.every(value => value == null || value === '')) return [null, null, null];
  const [latitude, longitude, radius] = values;
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90 ||
      !Number.isFinite(longitude) || longitude < -180 || longitude > 180 ||
      !Number.isInteger(radius) || radius < 1 || radius > 2147483647) {
    fail(400, 'Enter valid latitude and longitude and a positive radius in whole meters.');
  }
  return values;
}

export async function updateLocation(body) {
  const description = text(body.description, 'description', 20000, { nullable: true });
  const result = await query('update attendance_app.locations set description=$1, latitude=$2, longitude=$3, ' +
    'radius_meters=$4, updated_at=' + now + ' where id=$5 and is_active returning *',
  [description, ...locationGps(body), id(body.id, 'location ID')]);
  return { item: found(result, 'Location not found.') };
}

type ReferenceInput = { id?: string | number; name?: string; description?: string; latitude?: number; longitude?: number; radius_meters?: number };

export type OrganizerRecord = { id: string; name: string; description: string | null };
export type LocationRecord = OrganizerRecord & {
  latitude: number | null;
  longitude: number | null;
  radius_meters: number | null;
};

const referenceTables = { locations: 'attendance_app.locations', organizers: 'attendance_app.organizers' };
type ReferenceRecords = { locations: LocationRecord; organizers: OrganizerRecord };

export async function listActiveReferences<T extends keyof ReferenceRecords>(type: T) {
  const { rows } = await query<ReferenceRecords[T]>('select * from ' + referenceTables[type] + ' where is_active order by name, id');
  return rows;
}

export async function referenceList(type: 'locations' | 'organizers', action: 'list' | 'delete' | 'create', input?: ReferenceInput) {
  const body = input ?? {};
  const table = referenceTables[type];
  if (action === 'list') {
    return { [type]: await listActiveReferences(type) };
  }
  if (action === 'delete') {
    found(await query('update ' + table + ' set is_active=false, updated_at=' + now + ' where id=$1 returning id',
      [id(body.id)]), 'Entry not found.');
    return {};
  }
  const name = text(body.name, 'name', 200, { required: true });
  const description = text(body.description, 'description', 20000, { nullable: true });
  const location = type === 'locations';
  const extraColumns = location ? ', latitude, longitude, radius_meters' : '';
  const extraValues = location ? ',$3,$4,$5' : '';
  const extraUpdate = location ? 'latitude=excluded.latitude, longitude=excluded.longitude, radius_meters=excluded.radius_meters, ' : '';
  const result = await query(
    'insert into ' + table + ' as existing (name, description' + extraColumns + ') values ($1,$2' + extraValues + ') ' +
    'on conflict (lower(name)) do update set name=excluded.name, description=excluded.description, ' +
    extraUpdate + 'is_active=true, updated_at=' + now + ' where not existing.is_active returning *',
    location ? [name, description, ...locationGps(body)] : [name, description],
  );
  if (!result.rowCount) fail(409, 'An active entry already uses that name.');
  return { item: result.rows[0] };
}

export async function readSettings() {
  const { rows } = await query('select setting_key, setting_value, setting_type, description from attendance_app.system_settings where is_active');
  return { settings: Object.fromEntries(rows.map(row => {
    const { setting_key: key, setting_value: raw, setting_type: type, description } = row;
    let value = raw;
    if (type === 'boolean') value = raw === 'true';
    if (type === 'integer') value = Number.parseInt(raw, 10);
    if (type === 'json') {
      try { value = JSON.parse(raw); } catch { value = null; }
    }
    return [key, { value, type, description }];
  })) };
}

export async function updateSettings(body) {
  const settings = body.settings;
  if (!settings || typeof settings.auto_status_detection !== 'boolean' || !Number.isInteger(settings.late_grace_period) ||
      settings.late_grace_period < 0 || settings.late_grace_period > 120) fail(400, 'Invalid attendance settings.');
  const values = {
    auto_status_detection: String(settings.auto_status_detection),
    late_grace_period: String(settings.late_grace_period),
    update_frequency: choice(settings.update_frequency, 'update frequency', ['realtime', 'batch', 'manual']),
    ...(settings.system_status === undefined ? {} : {
      system_status: choice(settings.system_status, 'system status', ['active', 'maintenance', 'disabled']),
    }),
  };
  return transaction(async run => {
    for (const [key, value] of Object.entries(values)) await run(
      'update attendance_app.system_settings set setting_value=$1, updated_at=' + now + ' where setting_key=$2 and is_active',
      [value, key],
    );
    await run("update attendance_app.system_settings set setting_value=(" + now +
      ")::text, updated_at=" + now + " where setting_key='last_settings_update'");
    return {};
  });
}

import { createHash } from 'node:crypto';
import { defaultAttendanceBackground } from '../attendance-background';
import { query } from '../db.mts';

function backgroundUrl(version: string) {
  return `/api/attendance-background?v=${version}`;
}

export async function readAttendanceBackgroundUrl() {
  const { rows: [background] } = await query<{ version: string }>(
    'select version from attendance_app.attendance_background where singleton',
  );
  return background ? backgroundUrl(background.version) : defaultAttendanceBackground;
}

export async function readAttendanceBackgroundImage(version: string) {
  const { rows: [background] } = await query<{ image: Buffer }>(
    'select image from attendance_app.attendance_background where singleton and version=$1', [version],
  );
  return background?.image;
}

export async function saveAttendanceBackground(image: Buffer) {
  const version = createHash('sha256').update(image).digest('hex');
  await query(`insert into attendance_app.attendance_background (version, image) values ($1, $2)
    on conflict (singleton) do update set version=excluded.version, image=excluded.image`, [version, image]);
  return backgroundUrl(version);
}

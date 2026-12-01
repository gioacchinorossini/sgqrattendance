import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import type { NextRequest } from 'next/server';
import { currentUser } from './data/users';

export const sessionCookie = 'qr_attendance_db_session';
const lifetime = 8 * 60 * 60;

function secret() {
  const configured = process.env.ATTENDANCE_SESSION_SECRET;
  if (configured?.length >= 32) return configured;
  if (process.env.NODE_ENV !== 'development') return null;
  globalThis.attendanceDevSecret ??= randomBytes(32);
  return globalThis.attendanceDevSecret;
}

function sign(payload: string, key: string | Buffer) {
  return createHmac('sha256', key).update(payload).digest('base64url');
}

export function createSession(userId: string, adminPasswordHash?: string) {
  const key = secret();
  if (!key) return null;
  const payload = Buffer.from(JSON.stringify({
    sub: userId, expires: Math.floor(Date.now() / 1000) + lifetime,
    ...(adminPasswordHash && { adminPasswordVersion: sign('admin-password:' + adminPasswordHash, key) }),
  })).toString('base64url');
  return payload + '.' + sign(payload, key);
}

function readSignedPayload(token: unknown, purpose = '') {
  const key = secret();
  if (typeof token !== 'string' || token.length > 512 || !key) return null;
  const [payload, signature, extra] = token.split('.');
  if (!payload || !signature || extra !== undefined) return null;
  const actual = Buffer.from(signature);
  const expected = Buffer.from(sign(purpose + payload, key));
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  try {
    return JSON.parse(Buffer.from(payload, 'base64url').toString());
  } catch {
    return null;
  }
}

export async function getSession() {
  const session = readSignedPayload((await cookies()).get(sessionCookie)?.value);
  if (!Number.isSafeInteger(session?.expires) || session.expires <= Math.floor(Date.now() / 1000)) return null;
  if (typeof session?.sub !== 'string' || !/^[1-9]\d{0,18}$/.test(session.sub)) return null;
  const key = secret();
  return currentUser(session.sub, hash => key !== null && session.adminPasswordVersion === sign('admin-password:' + hash, key));
}

const eventQrPrefix = 'attendance-event:';

export type EventScanAction = 'check_in' | 'check_out';

export function createEventCode(eventId: string) {
  const key = secret();
  if (!key) return null;
  // Keep the original check-in payload so already printed QR codes remain identical.
  const payload = Buffer.from(JSON.stringify({ eventId, action: 'check_in' })).toString('base64url');
  return eventQrPrefix + payload + '.' + sign(eventQrPrefix + payload, key);
}

export function readEventCode(code: unknown): { eventId: string } | null {
  const payload = typeof code === 'string' && code.startsWith(eventQrPrefix)
    ? readSignedPayload(code.slice(eventQrPrefix.length), eventQrPrefix) : null;
  if (typeof payload?.eventId !== 'string' || !/^[1-9]\d{0,18}$/.test(payload.eventId)) return null;
  if (payload.action !== 'check_in' && payload.action !== 'check_out') return null;
  return { eventId: payload.eventId };
}

export function cookieOptions(request: NextRequest, maxAge: number | undefined = lifetime) {
  return {
    httpOnly: true, sameSite: 'lax' as const, secure: request.nextUrl.protocol === 'https:',
    maxAge, path: '/',
  };
}

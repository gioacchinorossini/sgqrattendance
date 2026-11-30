import type { NextRequest, NextResponse } from 'next/server';
import { fail } from './data/shared';
import { login } from './data/users';
import { cookieOptions, createSession, sessionCookie } from './session';

export async function signInSession(request: NextRequest, response: NextResponse, body: Record<string, unknown>, admin: boolean) {
  const user = await login(body);
  if (admin && user.role !== 'admin') fail(403, 'Administrator privileges required.');

  const token = createSession(user.id);
  if (!token) fail(503, 'Set ATTENDANCE_SESSION_SECRET to at least 32 characters.');
  const options = cookieOptions(request);
  if (admin && body.rememberMe !== 'on') delete options.maxAge;
  response.cookies.set(sessionCookie, token, options);
  return response;
}

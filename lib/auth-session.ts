import type { NextRequest, NextResponse } from 'next/server';
import { fail } from './data/shared';
import { login } from './data/users';
import { cookieOptions, createSession, sessionCookie } from './session';

export async function signInSession(request: NextRequest, response: NextResponse, body: Record<string, unknown>, requiredRole?: 'admin' | 'student') {
  const { user, adminPasswordHash } = await login(body);
  if (requiredRole && user.role !== requiredRole) {
    fail(403, requiredRole === 'admin' ? 'Administrator privileges required.' : 'Sign in with a student account to record attendance.');
  }

  const token = createSession(user.id, adminPasswordHash);
  if (!token) fail(503, 'Set ATTENDANCE_SESSION_SECRET to at least 32 characters.');
  const options = cookieOptions(request);
  if (requiredRole === 'admin' && body.rememberMe !== 'on') delete options.maxAge;
  response.cookies.set(sessionCookie, token, options);
  return response;
}

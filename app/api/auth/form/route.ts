import { NextResponse, type NextRequest } from 'next/server';
import type { AuthErrorCode } from '@/lib/auth-flow';
import { signInSession } from '@/lib/auth-session';
import { ApiError } from '@/lib/data/shared';
import { register } from '@/lib/data/users';
import { eventAttendancePath } from '@/lib/event-attendance-link';

function redirect(path: string) {
  return new NextResponse(null, { status: 303, headers: { Location: path, 'Cache-Control': 'no-store' } });
}

export async function POST(request: NextRequest) {
  const origin = request.headers.get('origin');
  if (origin && URL.parse(origin)?.host !== request.headers.get('host')) {
    return new NextResponse('Origin does not match this application.', { status: 403 });
  }
  if (!request.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded')) {
    return new NextResponse('Expected a form submission.', { status: 415 });
  }
  const raw = await request.text();
  if (raw.length > 16_384) return new NextResponse('Request is too large.', { status: 413 });

  const form = Object.fromEntries(new URLSearchParams(raw));
  const admin = form.flow === 'admin';
  const registering = form.flow === 'register';
  const eventCode = form.eventCode?.startsWith('attendance-event:') && form.eventCode.length <= 600 ? form.eventCode : '';
  const eventPath = eventCode ? eventAttendancePath(eventCode, true) : '';
  const returnPage = admin ? '/admin/login' : registering
    ? '/register' + (eventCode ? '?' + new URLSearchParams({ eventCode }) : '')
    : eventPath || '/';
  const activityFailed = (code: AuthErrorCode) => redirect(returnPage + (returnPage.includes('?') ? '&' : '?') + 'authError=' + code);

  try {
    if (registering) {
      if (form.password !== form.confirmPassword) return activityFailed('password_mismatch');
      await register(form);
    }
    return await signInSession(request, redirect(admin ? '/admin' : eventPath || '/dashboard'), form,
      admin ? 'admin' : eventPath ? 'student' : undefined);
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 401) return activityFailed('credentials');
      if (error.status === 403) return activityFailed(admin ? 'administrator' : 'student');
      if (error.status === 400) return activityFailed(registering ? 'registration_invalid' : 'invalid');
    }
    if ((error as { code?: string } | null)?.code === '23505' && registering) return activityFailed('account_exists');
    console.error('Attendance form sign-in failed:', error instanceof Error ? error.name : 'Unknown error');
    return activityFailed('unavailable');
  }
}

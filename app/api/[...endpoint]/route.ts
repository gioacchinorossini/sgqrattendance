import { NextResponse, type NextRequest } from 'next/server';
import { cookieOptions, getSession, sessionCookie } from '../../../lib/session';
import { signInSession } from '../../../lib/auth-session';
import { ApiError } from '../../../lib/data/shared';
import { listUsers, register, updateUser } from '../../../lib/data/users';
import { analytics, deleteEvent, issueEventCode, listEvents, saveEvent, setEventQrAction } from '../../../lib/data/events';
import { dashboardOverview, deleteAttendance, departmentCounts, listAttendance, markAbsent, markAttendance, scanEventCode, updateAttendance } from '../../../lib/data/attendance';
import { createSurvey, deleteSurvey, listSurveys, submitSurvey, surveyDetails, surveyResponses, surveyStats, updateSurvey } from '../../../lib/data/surveys';
import { readSettings, referenceList, updateLocation, updateSettings } from '../../../lib/data/settings';

type Context = {
  body: Record<string, unknown>;
  user: NonNullable<Awaited<ReturnType<typeof getSession>>>;
  params: URLSearchParams;
};

type Endpoint = [
  permission: 'user' | 'staff' | 'admin',
  run: (context: Context) => Promise<object>,
  status?: number,
];

const endpoints: Partial<Record<string, Endpoint>> = {
  'GET events/list': ['user', ({ user }) => listEvents(user)],
  'GET events/qr': ['staff', ({ params, user }) => issueEventCode(params, user), 200],
  'POST events/qr_action': ['staff', ({ body }) => setEventQrAction(body.eventId, body.action), 200],
  'POST attendance/event_scan': ['user', ({ body, user }) => scanEventCode(body, user)],
  'GET attendance/list_by_user': ['user', ({ params, user }) => listAttendance('by_user', params, user)],
  'GET surveys/list_by_event': ['user', ({ params, user }) => listSurveys(params, user)],
  'GET surveys/details': ['user', ({ params, user }) => surveyDetails(params, user)],
  'POST surveys/submit': ['user', ({ body, user }) => submitSurvey(body, user), 201],
  'GET attendance/list_by_event': ['staff', ({ params }) => listAttendance('by_event', params)],
  'POST attendance/mark': ['staff', ({ body }) => markAttendance(body)],
  'GET attendance/department_counts': ['staff', ({ params }) => departmentCounts(params)],
  'GET attendance/list_recent': ['admin', ({ params }) => listAttendance('recent', params)],
  'GET attendance/overview': ['admin', () => dashboardOverview()],
  'POST attendance/mark_absent': ['admin', ({ body }) => markAbsent(body)],
  'POST attendance/update': ['admin', ({ body, user }) => updateAttendance(body, user)],
  'POST attendance/delete': ['admin', ({ body }) => deleteAttendance(body)],
  'GET events/admin_analytics': ['admin', ({ params }) => analytics(params)],
  'POST events/create': ['admin', ({ body, user }) => saveEvent(body, user, false), 201],
  'POST events/update': ['admin', ({ body, user }) => saveEvent(body, user, true)],
  'POST events/delete': ['admin', ({ body }) => deleteEvent(body)],
  'GET users/admin_list': ['admin', () => listUsers()],
  'POST users/admin_create': ['admin', ({ body }) => register(body, true), 201],
  'POST users/admin_update': ['admin', ({ body }) => updateUser(body)],
  'GET locations/list': ['admin', () => referenceList('locations', 'list')],
  'POST locations/create': ['admin', ({ body }) => referenceList('locations', 'create', body), 201],
  'POST locations/update': ['admin', ({ body }) => updateLocation(body)],
  'POST locations/delete': ['admin', ({ body }) => referenceList('locations', 'delete', body)],
  'GET organizers/list': ['admin', () => referenceList('organizers', 'list')],
  'POST organizers/create': ['admin', ({ body }) => referenceList('organizers', 'create', body), 201],
  'POST organizers/delete': ['admin', ({ body }) => referenceList('organizers', 'delete', body)],
  'GET surveys/stats': ['admin', ({ params }) => surveyStats(params)],
  'GET surveys/responses': ['admin', ({ params }) => surveyResponses(params)],
  'POST surveys/create': ['admin', ({ body, user }) => createSurvey(body, user), 201],
  'POST surveys/update': ['admin', ({ body }) => updateSurvey(body)],
  'POST surveys/delete': ['admin', ({ body }) => deleteSurvey(body)],
  'GET settings': ['admin', () => readSettings()],
  'POST settings': ['admin', ({ body }) => updateSettings(body)],
};

function json(data: object, status = 200) {
  return NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
}

function error(message: string, status: number) {
  return json({ success: false, message }, status);
}

async function handler(request: NextRequest, { params: routeParams }: { params: Promise<{ endpoint: string[] }> }) {
  const path = (await routeParams).endpoint.join('/');
  const method = request.method;
  const definition = endpoints[method + ' ' + path];
  const auth = method === 'POST' && ['login', 'admin_login', 'register', 'logout'].includes(path);
  if (!auth && !definition) return error('Endpoint not found.', 404);

  let body: Record<string, unknown> = {};
  if (method === 'POST') {
    const origin = request.headers.get('origin');
    if (origin && URL.parse(origin)?.host !== request.headers.get('host')) {
      return error('Origin does not match this application.', 403);
    }
    if (path === 'logout') {
      const response = json({ success: true });
      response.cookies.set(sessionCookie, '', cookieOptions(request, 0));
      return response;
    }
    const raw = await request.text();
    if (raw.length > 3000000) return error('Request is too large.', 413);
    try {
      body = JSON.parse(raw);
      if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error();
    } catch {
      return error('Expected a JSON object.', 400);
    }
  }

  try {
    if (auth && path === 'register') return json({ success: true, ...await register(body) }, 201);
    if (auth && (path === 'login' || path === 'admin_login')) {
      return await signInSession(request, json({ success: true }), body, path === 'admin_login' ? 'admin' : undefined);
    }

    if (!definition) return error('Endpoint not found.', 404);
    const [permission, run, status] = definition;
    const user = await getSession();
    if (!user) return error('Sign in to continue.', 401);
    if ((permission === 'admin' && user.role !== 'admin') || (permission === 'staff' && user.role === 'student')) {
      return error('Access denied.', 403);
    }
    const result = await run({ body, user, params: request.nextUrl.searchParams });
    const checkedIn = 'action' in result && result.action === 'check_in';
    return json({ success: true, ...result }, status ?? (checkedIn ? 201 : 200));
  } catch (cause) {
    if (cause instanceof ApiError) return error(cause.message, cause.status);
    if (cause.code === '23505') {
      if (path === 'register' || path.startsWith('users/')) return error('An account already uses that email or student ID.', 409);
      return error('A matching record already exists.', 409);
    }
    if (cause.code === '23503') return error('A related record is no longer available.', 409);
    console.error('Attendance operation failed', method, path, cause.code || cause.name);
    if (!process.env.SUPABASE_DB_URL) return error('Set SUPABASE_DB_URL in .env.local.', 503);
    return error('The attendance database could not complete the request.', 503);
  }
}

export const GET = handler;
export const POST = handler;

import { createHmac, randomUUID } from 'node:crypto';
import { devices, expect, test, type Locator, type Page } from '@playwright/test';
import bcrypt from 'bcryptjs';
import jsQR from 'jsqr';
import { query } from '../../lib/db.mts';

function tunnelHeaders(baseURL: string | undefined) {
  return baseURL && new URL(baseURL).hostname.endsWith('.ngrok-free.dev')
    ? { 'ngrok-skip-browser-warning': 'playwright' } : undefined;
}

async function continueThroughTunnel(page: Page, expected: Locator) {
  if (!new URL(page.url()).hostname.endsWith('.ngrok-free.dev')) return;
  const visit = page.getByRole('button', { name: 'Visit Site', exact: true });
  await expect(expected.or(visit).first()).toBeVisible({ timeout: 15_000 });
  if (await visit.isVisible()) await visit.click();
}

async function selectAttendanceYear(page: Page, year: string) {
  await page.getByRole('button', { name: /^Year level:/ }).click();
  await page.getByRole('dialog', { name: 'Select year level' }).getByRole('button', { name: year, exact: true }).click();
}

async function selectAttendanceCourse(page: Page, course: string) {
  await page.getByRole('button', { name: /^Course:/ }).click();
  const picker = page.getByRole('dialog', { name: 'Select course' });
  await picker.getByRole('searchbox', { name: 'Search courses' }).fill(course);
  await picker.getByRole('button', { name: `${course} —`, exact: false }).click();
}

async function enterAttendanceSection(page: Page, section: string) {
  await page.getByRole('button', { name: /^Section:/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Enter section' });
  const input = dialog.getByLabel('Section', { exact: true });
  await input.fill(section);
  await expect(input).toHaveValue(section.toUpperCase());
  await dialog.getByRole('button', { name: 'Save section' }).click();
}

async function startEventAttendance(page: Page, action: 'Sign in' | 'Sign out' = 'Sign in') {
  const start = page.getByRole('button', { name: action, exact: true });
  await continueThroughTunnel(page, start);
  await start.click();
}

test('sign-in forms use POST with JavaScript disabled', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false, extraHTTPHeaders: tunnelHeaders(baseURL) });
  try {
    const page = await context.newPage();
    for (const path of ['/', '/admin/login', '/register']) {
      await page.goto(path);
      const form = page.locator('form');
      await expect(form).toHaveAttribute('method', 'post');
      await expect(form).toHaveAttribute('action', '/api/auth/form');
    }
  } finally {
    await context.close();
  }
});

test.describe('attendance backed by Supabase fixtures', () => {
  test.skip(process.env.ATTENDANCE_E2E_WRITE_FIXTURES !== '1', 'Set ATTENDANCE_E2E_WRITE_FIXTURES=1 to use disposable database fixtures.');

  const fixture = 'Attendance E2E ' + randomUUID();
  const newEvent = fixture + ' Create';
  const timedEvent = fixture + ' Timed QR';
  const email = randomUUID() + '@csab.edu.ph';
  const studentEmail = randomUUID() + '@csab.edu.ph';
  const studentNumber = 'E2E-STUDENT-' + randomUUID();
  const studentName = fixture + ' Student';
  const password = 'Fixture1234-' + randomUUID();
  const center = { latitude: 14.5995, longitude: 120.9842, accuracy: 8 };
  const studentId = 'E2E-' + randomUUID();

  test.beforeAll(async () => {
    await query('insert into attendance_app.users (email,name,password_hash,student_id,course,role) values ($1,$2,$3,$4,$5,$6)',
      [email, fixture, await bcrypt.hash(password, 4), studentId, 'BSIT', 'admin']);
    await query('insert into attendance_app.users (email,name,password_hash,student_id,course,role,year_level) values ($1,$2,$3,$4,$5,$6,$7)',
      [studentEmail, studentName, await bcrypt.hash(password, 4), studentNumber, 'BSIT', 'student', '3rd Year']);
    await query('insert into attendance_app.locations (name,latitude,longitude,radius_meters) values ($1,$2,$3,100)',
      [fixture, center.latitude, center.longitude]);
    await query("insert into attendance_app.events (title,location,start_time,end_time,attendance_mode,require_sign_in,attendance_is_open) " +
      "values ($1,$1,timezone('Asia/Manila',now()) - interval '1 hour',timezone('Asia/Manila',now()) + interval '1 hour','event_qr',false,true)", [fixture]);
  });

  test.afterAll(async () => {
    try {
      await query('delete from attendance_app.surveys s using attendance_app.users u where s.created_by=u.id and u.email=$1 and s.title=$2',
        [email, fixture + ' Survey']);
      await query('delete from attendance_app.events where title in ($1,$2,$3)', [fixture, newEvent, timedEvent]);
      await query('delete from attendance_app.locations where name=$1', [fixture]);
      await query('delete from attendance_app.organizers where name=$1', [fixture]);
      await query('delete from attendance_app.users where email in ($1,$2)', [email, studentEmail]);
    } finally {
      await globalThis.attendanceDbPool?.end();
      globalThis.attendanceDbPool = undefined;
    }
  });

  async function login(page: Page) {
    await page.goto('/admin/login');
    await continueThroughTunnel(page, page.getByLabel('Username or email'));
    await page.getByLabel('Username or email').fill(email);
    await page.getByLabel('Password', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'Login' }).click();
    await expect(page).toHaveURL(/\/admin$/);
  }

  test('logs in without JavaScript and receives the Events list in server-rendered HTML', async ({ browser, baseURL }) => {
    const context = await browser.newContext({ baseURL, javaScriptEnabled: false, extraHTTPHeaders: tunnelHeaders(baseURL) });
    try {
      const page = await context.newPage();
      const insecureUrls: string[] = [];
      page.on('request', request => {
        if (new URL(request.url()).searchParams.has('password')) insecureUrls.push(new URL(request.url()).pathname);
      });
      await login(page);
      const overview = await context.request.get('/admin');
      expect(await overview.text()).toContain('Upcoming Events');
      const response = await context.request.get('/admin/events');
      expect(response.ok()).toBe(true);
      const html = await response.text();
      const rows = html.match(/<tbody id="eventsTableBody">([\s\S]*?)<\/tbody>/)?.[1];
      expect(rows).toContain(fixture);
      expect(insecureUrls).toEqual([]);
    } finally {
      await context.close();
    }
  });

  test('creates an event using saved location and organizer chips', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await login(page);
    await page.goto('/admin/events');
    await page.getByRole('button', { name: 'Create Event' }).click();
    const event = page.getByRole('dialog', { name: 'Create Event' });
    await event.getByLabel('Event title').fill(newEvent);
    await event.getByRole('button', { name: 'Select location' }).click();
    const search = event.getByRole('combobox', { name: 'Search locations' });
    await search.fill('No saved location ' + randomUUID());
    await search.press('Enter');
    await expect(event.getByText('No matches')).toBeVisible();
    await expect(event.locator('[name="location"]')).toHaveValue('');
    await search.fill(fixture);
    await search.press('ArrowDown');
    await search.press('Enter');
    await expect(event.getByRole('button', { name: `Change location from ${fixture}` })).toBeVisible();
    await event.getByRole('button', { name: 'Remove location' }).click();
    await expect(event.locator('[name="location"]')).toHaveValue('');
    await event.getByRole('button', { name: 'Select location' }).click();
    await search.press('Escape');
    await expect(search).toBeHidden();
    await expect(event).toBeVisible();
    await event.getByRole('button', { name: 'Select location' }).click();
    await search.fill(fixture);
    await event.getByRole('option', { name: fixture, exact: true }).click();

    await event.getByRole('button', { name: 'Add location' }).click();
    await page.getByRole('dialog', { name: 'Add Location' }).getByRole('button', { name: 'Cancel' }).click();
    await expect(event.locator('[name="location"]')).toHaveValue(fixture);
    await event.getByRole('button', { name: 'Add organizer' }).click();
    const organizer = page.getByRole('dialog', { name: 'Add Organizer' });
    await organizer.getByLabel('Organizer name').fill(fixture);
    await organizer.getByRole('button', { name: 'Save Organizer' }).click();
    await expect(event).toBeVisible();
    await expect(event.getByLabel('Event title')).toHaveValue(newEvent);
    await expect(event.locator('[name="location"]')).toHaveValue(fixture);
    await event.getByRole('button', { name: 'Select organizer' }).click();
    await event.getByRole('combobox', { name: 'Search organizers' }).fill(fixture);
    await event.getByRole('option', { name: fixture, exact: true }).click();
    await event.getByLabel('Starts').fill('2030-01-01T09:00');
    await event.getByLabel('Ends').fill('2030-01-01T08:00');
    await event.getByRole('button', { name: 'Create Event' }).click();
    await expect(event.getByRole('alert')).toHaveText('End time must follow start time.');
    await expect(event.getByLabel('Event title')).toHaveValue(newEvent);
    await expect(event.locator('[name="location"]')).toHaveValue(fixture);
    await event.getByLabel('Ends').fill('2030-01-01T10:00');
    await event.getByRole('button', { name: 'Create Event' }).click();
    await expect(page.getByRole('row').filter({ hasText: newEvent })).toBeVisible();
    const { rows: [saved] } = await query('select location, organizer from attendance_app.events where title=$1', [newEvent]);
    expect(saved).toEqual({ location: fixture, organizer: fixture });
    await page.getByRole('button', { name: 'Create Event' }).click();
    await expect(event.getByRole('button', { name: 'Select location' })).toBeVisible();
    await expect(event.getByRole('button', { name: 'Select organizer' })).toBeVisible();
    await query('delete from attendance_app.events where title=$1', [newEvent]);
  });

  test('opens the event QR and enforces the venue radius', async ({ browser, page, baseURL }) => {
    await login(page);
    await page.goto('/admin/events');
    await page.getByText('More filters', { exact: true }).click();
    await page.locator('#eventsLocationFilter').selectOption(fixture);
    const event = page.getByRole('row').filter({ hasText: fixture });
    await expect(page.locator('#eventsTableBody tr')).toHaveCount(1);
    await page.getByRole('button', { name: 'Clear filters' }).click();
    await expect(page.locator('#eventsLocationFilter')).toHaveValue('');
    await event.getByRole('button', { name: 'View QR' }).click();
    const canvas = page.locator('#eventQrModal canvas');
    await expect(canvas).toBeVisible();
    const pixels = await canvas.evaluate((element: HTMLCanvasElement) => {
      const { width, height } = element;
      const canvas = element.getContext('2d');
      if (!canvas) throw new Error('QR canvas has no 2D context.');
      return { width, height, data: Array.from(canvas.getImageData(0, 0, width, height).data) };
    });
    const code = jsQR(Uint8ClampedArray.from(pixels.data), pixels.width, pixels.height);
    expect(code).not.toBeNull();
    const url = new URL(code!.data);
    expect(url.origin).toBe(new URL(baseURL!).origin);
    expect(url.pathname).toBe('/event-attendance');

    const mobile = process.env.PLAYWRIGHT_ANDROID_PROFILE === '1' ? devices['Pixel 7'] : {};
    const context = await browser.newContext({ ...mobile, baseURL, permissions: ['geolocation'], geolocation: { ...center, latitude: 14.602 } });
    const guestNumber = 'Guest-' + randomUUID();
    async function fillGuestDetails(guest: Page) {
      await guest.getByLabel('Student ID').fill(guestNumber);
      await guest.getByLabel('Full name').fill('Attendance Test Guest');
      await selectAttendanceCourse(guest, 'BSIT');
      await selectAttendanceYear(guest, '2nd Year');
      await expect(guest.getByText('Department: CABECS', { exact: true })).toBeVisible();
      await enterAttendanceSection(guest, 'a');
      await guest.getByRole('button', { name: 'Continue' }).click();
    }
    try {
      const guest = await context.newPage();
      await guest.goto(url.href);
      await startEventAttendance(guest);
      expect(await guest.evaluate(() => window.isSecureContext)).toBe(true);
      await fillGuestDetails(guest);
      const recordAttendance = guest.getByRole('button', { name: 'Record Attendance' });
      await recordAttendance.click();
      await expect(guest.getByRole('alert').filter({ hasText: /outside.*100 m attendance radius/ })).toBeVisible();
      await context.setGeolocation(center);
      await guest.getByRole('button', { name: 'Refresh Location' }).click();
      await recordAttendance.click();
      await expect(guest.getByRole('heading', { name: 'Attendance Recorded!' })).toBeVisible();
      const qrDialog = page.locator('#eventQrModal');
      const attendanceAction = qrDialog.getByLabel('Attendance action');
      await attendanceAction.selectOption('check_out');
      await expect(attendanceAction).toBeEnabled();
      await expect(attendanceAction).toHaveValue('check_out');
      const link = qrDialog.getByRole('link', { name: 'Open attendance page' });
      await expect(link).toHaveAttribute('href', url.href);
      await guest.goto(url.href);
      await startEventAttendance(guest, 'Sign out');
      await expect(guest.getByRole('heading', { name: 'Student details' })).toBeVisible();
      await fillGuestDetails(guest);
      await guest.getByRole('button', { name: 'Record Check-out' }).click();
      await expect(guest.getByRole('heading', { name: 'Check-out Recorded!' })).toBeVisible();
    } finally {
      await context.close();
    }

    await page.locator('#eventQrModal').getByRole('button', { name: 'Close', exact: true }).click();
    await event.getByRole('button', { name: 'View event details' }).click();
    const details = page.getByRole('dialog', { name: fixture });
    await expect(details.locator('.modal-content')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
    const guestRecord = details.getByRole('row').filter({ hasText: 'Attendance Test Guest' });
    await expect(guestRecord.getByRole('cell', { name: 'BSIT', exact: true })).toBeVisible();
    await expect(guestRecord.getByRole('cell', { name: '2nd Year', exact: true })).toBeVisible();
    await expect(guestRecord.getByRole('cell', { name: 'CABECS', exact: true })).toBeVisible();
    const diagrams = [
      ['By Department', /CABECS: 1/], ['By Course', /BSIT: 1/], ['By Year Level', /2nd Year: 1/],
    ] as const;
    for (const [title, summary] of diagrams) {
      const chart = details.getByRole('img', { name: `${title} attendance chart` });
      await expect(chart).toHaveAccessibleDescription(summary);
      await expect.poll(() => chart.evaluate((canvas: HTMLCanvasElement) => {
        const pixels = canvas.getContext('2d')?.getImageData(0, 0, canvas.width, canvas.height).data;
        return pixels?.some((value, index) => index % 4 === 3 && value > 0);
      })).toBe(true);
    }
    await details.getByRole('button', { name: 'Close details' }).click();
    await expect(event).toContainText('No sign-in required');
    await event.getByRole('button', { name: 'Edit event' }).click();
    const form = page.locator('#editEventForm');
    await form.locator('[name="require_sign_in"]').selectOption('true');
    await form.getByRole('button', { name: 'Update Event' }).click();
    await expect(form).toBeHidden();
    await expect(event).not.toContainText('No sign-in required');

    const studentContext = await browser.newContext({ ...mobile, baseURL, permissions: ['geolocation'], geolocation: center });
    try {
      const student = await studentContext.newPage();
      await student.goto(url.href);
      await startEventAttendance(student);
      await continueThroughTunnel(student, student.getByLabel('Username or email'));
      await expect(student.getByText('Sign in as a student to record attendance', { exact: false })).toBeVisible();
      await student.getByLabel('Username or email').fill(studentEmail);
      await student.getByLabel('Password', { exact: true }).fill(password);
      await student.getByRole('button', { name: 'Sign in', exact: true }).click();
      await expect(student.getByLabel('Student ID')).toHaveValue(studentNumber);
      await expect(student.getByRole('button', { name: /^Course: BSIT/ })).toBeVisible();
      await expect(student.getByRole('button', { name: 'Year level: 3rd Year' })).toBeVisible();
      await enterAttendanceSection(student, 'a');
      await student.getByRole('button', { name: 'Continue' }).click();
      await student.getByRole('button', { name: 'Record Attendance' }).click();
      await expect(student.getByRole('heading', { name: 'Attendance Recorded!' })).toBeVisible();
    } finally {
      await studentContext.close();
    }

    await page.goto('/admin/attendance');
    await page.getByLabel('Event', { exact: true }).selectOption({ label: fixture });
    const attendance = page.getByRole('row').filter({ hasText: 'Attendance Test Guest' }).filter({ hasText: fixture });
    await attendance.getByRole('button', { name: 'Edit attendance' }).click();
    const editAttendance = page.getByRole('dialog', { name: 'Edit attendance' });
    await expect(editAttendance.getByRole('combobox', { name: 'Course' })).toHaveValue('BSIT');
    await expect(editAttendance.getByRole('combobox', { name: 'Year level' })).toHaveValue('2nd Year');
    await editAttendance.getByLabel('Status').selectOption('left_early');
    await editAttendance.getByLabel('Notes').fill('Fixture attendance update');
    await editAttendance.getByRole('button', { name: 'Save changes' }).click();
    await expect(attendance).toContainText('Left early');

    await page.goto('/admin/settings');
    await expect(page.getByRole('heading', { name: 'System Settings' })).toBeVisible();
    await expect(page.getByRole('checkbox', { name: 'Enable Auto Status Detection' })).toBeVisible();
  });

  test('keeps the event QR available to staff and closes submissions at the scheduled end', async ({ browser, page, baseURL }) => {
    const { rows: [event] } = await query<{ id: string }>(`insert into attendance_app.events
      (title,location,start_time,end_time,attendance_mode,require_sign_in,attendance_is_open) values ($1,$2,
      timezone('Asia/Manila',now()) - interval '2 hours', timezone('Asia/Manila',now()) + interval '1 hour','event_qr',false,true) returning id`,
      [timedEvent, fixture]);
    await login(page);
    const qrPath = (action: string) => '/api/events/qr?' + new URLSearchParams({ eventId: event.id, action });
    const response = await page.request.get(qrPath('check_in'));
    expect(response.ok()).toBe(true);
    const checkIn = await response.json();
    const again = await page.request.get(qrPath('check_in'));
    expect((await again.json()).code).toBe(checkIn.code);
    const payload = checkIn.code.slice('attendance-event:'.length).split('.')[0];
    expect(JSON.parse(Buffer.from(payload, 'base64url').toString())).toEqual({ eventId: event.id, action: 'check_in' });
    const checkOut = await (await page.request.get(qrPath('check_out'))).json();
    expect(checkOut.code).toBe(checkIn.code);
    const checkInUrl = new URL(checkIn.url, baseURL);

    const context = await browser.newContext({ baseURL, permissions: ['geolocation'], geolocation: center });
    try {
      const guest = await context.newPage();
      await guest.goto(checkInUrl.href);
      const key = process.env.ATTENDANCE_SESSION_SECRET;
      if (!process.env.PLAYWRIGHT_BASE_URL && key?.length >= 32) {
        const prefix = 'attendance-event:';
        const oldPayload = Buffer.from(JSON.stringify({ eventId: event.id, action: 'check_in', expires: 1 })).toString('base64url');
        const signature = createHmac('sha256', key).update(prefix + oldPayload).digest('base64url');
        const oldUrl = new URL(checkInUrl);
        oldUrl.searchParams.set('code', `${prefix}${oldPayload}.${signature}`);
        await guest.goto(oldUrl.href);
      }
      await startEventAttendance(guest);
      await guest.getByLabel('Student ID').fill('Timed-' + randomUUID());
      await guest.getByLabel('Full name').fill('Timing Test Guest');
      await selectAttendanceCourse(guest, 'BSIT');
      await selectAttendanceYear(guest, '2nd Year');
      await enterAttendanceSection(guest, 'a');
      await guest.getByRole('button', { name: 'Continue' }).click();
      const record = guest.getByRole('button', { name: 'Record Attendance' });
      await expect(record).toBeEnabled();

      await query("update attendance_app.events set end_time=timezone('Asia/Manila',now()) - interval '1 minute' where id=$1", [event.id]);
      const closedMessage = 'Attendance is closed because this event has ended.';
      await record.click();
      await expect(guest.getByRole('alert').filter({ hasText: closedMessage })).toBeVisible();
      await guest.goto(new URL(checkOut.url, baseURL).href);
      await expect(guest.getByText(closedMessage)).toBeVisible();
      const endedQr = await page.request.get(qrPath('check_in'));
      expect(endedQr.ok()).toBe(true);
      expect((await endedQr.json()).code).toBe(checkIn.code);

      await query("update attendance_app.events set end_time=timezone('Asia/Manila',now()) + interval '1 hour' where id=$1", [event.id]);
      await guest.goto(checkInUrl.href);
      await startEventAttendance(guest);
      await expect(guest.getByLabel('Student ID')).toBeVisible();
    } finally {
      await context.close();
      await query('delete from attendance_app.events where id=$1', [event.id]);
    }
  });

  test('classifies legacy courses and lets an admin restore a missing year', async ({ page }) => {
    const { rows: [event] } = await query<{ id: string }>('select id from attendance_app.events where title=$1', [fixture]);
    const guestNumber = 'Legacy-' + randomUUID();
    const { rows: [record] } = await query<{ id: string }>(`insert into attendance_app.attendance
      (event_id,guest_student_id,student_name,guest_course,check_in_time,status)
      values ($1,$2,'Legacy Test Guest','BSTMG',timezone('Asia/Manila',now()),'present') returning id`, [event.id, guestNumber]);
    const attendancePath = '/api/attendance/list_by_event?' + new URLSearchParams({ eventId: event.id });
    try {
      await login(page);
      const original = await (await page.request.get(attendancePath)).json();
      expect(original.attendances.find(row => row.id === record.id)).toMatchObject({ course: 'BSTM', department: 'CABECS', yearLevel: null });

      await page.goto('/admin/attendance');
      await page.getByRole('combobox', { name: 'Event', exact: true }).selectOption(event.id);
      const row = page.getByRole('row').filter({ hasText: 'Legacy Test Guest' });
      await row.getByRole('button', { name: 'Edit attendance' }).click();
      const editor = page.getByRole('dialog', { name: 'Edit attendance' });
      await expect(editor.getByRole('combobox', { name: 'Course' })).toHaveValue('BSTM');
      await expect(editor.getByRole('combobox', { name: 'Year level' })).toHaveValue('');
      await editor.getByRole('combobox', { name: 'Year level' }).selectOption('4th Year');
      await editor.getByRole('button', { name: 'Save changes' }).click();
      await expect(editor).toBeHidden();
      const updated = await (await page.request.get(attendancePath)).json();
      expect(updated.attendances.find(row => row.id === record.id)).toMatchObject({ course: 'BSTM', department: 'CABECS', yearLevel: '4th Year' });
    } finally {
      await query('delete from attendance_app.attendance where id=$1', [record.id]);
    }
  });

  test('manages student accounts, surveys, and event reports', async ({ page }) => {
    await login(page);
    await page.goto('/admin/students');
    const student = page.getByRole('row').filter({ hasText: studentNumber });
    await student.getByRole('button', { name: 'Edit user' }).click();
    const userEditor = page.getByRole('dialog', { name: 'Edit User' });
    await expect(userEditor.getByLabel('Department')).toHaveValue('CABECS');
    await userEditor.getByRole('combobox', { name: 'Course' }).selectOption('BSChem');
    await expect(userEditor.getByLabel('Department')).toHaveValue('CLASE');
    await userEditor.getByRole('button', { name: 'Save changes' }).click();
    await expect(student).toContainText('CLASE');
    await student.getByRole('button', { name: 'View attendance history' }).click();
    const history = page.getByRole('dialog', { name: /Attendance History/ });
    await expect(history.getByRole('table')).toBeVisible();
    await history.getByRole('button', { name: 'Close', exact: true }).click();

    await page.goto('/admin/surveys');
    const eventSelect = page.getByRole('combobox', { name: 'Event' });
    const [eventId] = await eventSelect.selectOption({ label: fixture });
    await expect(eventSelect).toHaveValue(eventId);
    const surveyTitle = fixture + ' Survey';
    await page.getByRole('button', { name: 'Create Survey' }).click();
    const surveyEditor = page.getByRole('dialog', { name: 'Create Survey' });
    await surveyEditor.getByLabel('Title').fill(surveyTitle);
    await surveyEditor.getByLabel('Question *').fill('How was the event?');
    await surveyEditor.getByLabel('Option 1').fill('Good');
    await surveyEditor.getByLabel('Option 2').fill('Needs improvement');
    await surveyEditor.getByRole('button', { name: 'Create Survey' }).click();
    const survey = page.getByRole('row').filter({ hasText: surveyTitle });
    await survey.getByRole('button', { name: 'View survey details' }).click();
    const surveyDetails = page.getByRole('dialog', { name: surveyTitle });
    await expect(surveyDetails.getByText('How was the event?')).toBeVisible();
    await surveyDetails.getByRole('button', { name: 'Statistics' }).click();
    await expect(surveyDetails.getByText('Total submissions')).toBeVisible();
    await surveyDetails.getByRole('button', { name: 'Responses' }).click();
    await expect(surveyDetails.getByText('No responses')).toBeVisible();
    await surveyDetails.getByRole('button', { name: 'Close', exact: true }).click();
    page.once('dialog', dialog => dialog.accept());
    await survey.getByRole('button', { name: 'Delete survey' }).click();
    await expect(survey).toHaveCount(0);

    await page.goto('/admin/reports');
    const report = page.getByRole('row').filter({ hasText: fixture });
    const exported = page.waitForEvent('download');
    await report.getByRole('button', { name: 'Export event report' }).click();
    expect((await exported).suggestedFilename()).toMatch(/^event_\d+\.csv$/);
    await report.getByRole('link', { name: 'Edit event' }).click();
    await expect(page.getByRole('dialog', { name: 'Edit Event' }).getByLabel('Event title')).toHaveValue(fixture);
  });
});

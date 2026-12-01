# SG Attendance for Next.js

The Next.js web app uses Supabase Postgres for accounts, events, attendance, surveys, and settings. Server-side routes connect to a private `attendance_app` schema. Sign-in uses bcrypt password hashes and signed Next.js session cookies, so users imported from MySQL can keep their passwords. The original Flutter and PHP applications continue using MySQL.

## Set up Supabase

1. Open your Supabase project's SQL Editor and run the migrations in order. Run [attendance](supabase/migrations/20261129000000_attendance.sql), [location GPS](supabase/migrations/20261129000001_location_gps.sql), [event attendance mode](supabase/migrations/20261129000002_event_attendance_mode.sql), [attendance section](supabase/migrations/20261129000003_attendance_section.sql), [event sign-in](supabase/migrations/20261129000004_event_sign_in.sql), [guest attendance](supabase/migrations/20261129000005_guest_attendance.sql), [attendance academic details](supabase/migrations/20261130000006_attendance_academic_details.sql), [event attendance opening](supabase/migrations/20261130000007_event_attendance_opening.sql), [attendance background](supabase/migrations/20261201000008_attendance_background.sql), and [event QR action](supabase/migrations/20261201000009_event_qr_action.sql).
2. In Supabase, open **Connect**, choose **Session pooler**, and copy the PostgreSQL connection string. Replace the password placeholder and percent-encode reserved characters in the password. [Supabase connection guide](https://supabase.com/docs/guides/database/connecting-to-postgres)
3. In this folder, copy `.env.example` to `.env.local` and set `SUPABASE_DB_URL` to that connection string. Keep the URL server-side. The app verifies the database's TLS certificate. If your connection requires a custom CA, set `SUPABASE_DB_CA_FILE` to the path of the certificate provided by Supabase.
4. Set `ATTENDANCE_SESSION_SECRET` to a stable random secret of at least 32 characters. Generate one locally with this command.

   ```powershell
   node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
   ```

5. Install dependencies with Node.js 22.12 or later. If you want to keep your existing data, run the MySQL import below before creating any accounts in Supabase.

   ```powershell
   npm.cmd ci
   ```

6. Run `npm.cmd run dev` and open [localhost:3000](http://localhost:3000). Sign in with an imported account, or use `/register` to create a student account with a school email.

For a fresh database, register your first account, then promote it using the Supabase SQL Editor. Replace the email in the query before running it.

```sql
update attendance_app.users
set role = 'admin'
where lower(email) = lower('your-account@csab.edu.ph');
```

## Import existing MySQL data

Run the import after applying the migration and before creating users or updating settings in Supabase. Start MySQL in XAMPP and set `MYSQL_IMPORT_URL` in `.env.local` to the legacy database's read-only connection string if you have one. Percent-encode reserved characters in the password.

From this folder, validate the import and then run it:

```powershell
node --experimental-strip-types --env-file=.env.local scripts/import-mysql.mts --dry-run
node --experimental-strip-types --env-file=.env.local scripts/import-mysql.mts
```

The dry run rolls back all destination changes. The committed import is a one-time copy and preserves record IDs, roles, and password hashes. It reports attendance rows and attendance logs with missing references as archived in the private `attendance_app.legacy_orphans` table. Those rows need a valid student and event before they can appear in attendance reports. MySQL stays available to the original apps, and each database receives its own future changes.

## Administrator interface

Open [localhost:3000/admin/login](http://localhost:3000/admin/login) for the admin sign-in. Administrators who sign in on the main page land on the overview at `/admin`. Each sidebar section has its own page and views under `app/(admin-dashboard)/admin`. The pages share an admin layout and require an administrator session.

The Dashboard, Events, Attendance, Locations, Organizers, Students, Surveys, Reports, and Settings pages load initial data on the server. React manages the main admin forms, filters, and dialogs. Browser controllers still handle device scanning, venue map interactions, and the inline reference forms opened from the event editor. The build compiles vendor CSS separately, and the CABECS theme is in `public/admin-assets/cabecs.css`. Run `npm.cmd run typecheck` to check the TypeScript app.

In **Locations**, add a venue or edit a saved one. Click or tap the map to place a pin, or choose **Use my location** to fill the coordinates after granting browser permission. Drag the pin or enter the coordinates manually to adjust it. A new pin previews a 100 m radius by default. Change the radius in meters to resize the circle, then save. Map tiles are provided by OpenStreetMap. Hosted device GPS capture requires HTTPS.

In **Events**, set **Attendance mode** when creating or editing an event. In **Staff scan student QR codes** mode, students display their QR codes for staff to scan. In **Students scan the event QR code** mode, open **QR** beside the event and choose **Check-in** or **Check-out** under **Attendance action**. Every scan of the same QR uses the event's saved action. Students enter their student ID, full name, and section, then select their course and year level. **Student sign-in** is required by default. Choose **Allow attendance without signing in** to let students submit the form directly. A student ID already on the roster must match the roster name and any recognized course and year level. Other IDs are recorded as guests. Events restricted by department or year level require a matching roster record. The Dashboard and event details group attendance by the recorded course and year level. The same QR code can be reused until the event's scheduled end time. Changes to the end time apply to QR codes already shared.

Course determines the department in attendance reports. To fill a missing year in an older record, open **Attendance Records**, select **Edit**, and choose the confirmed year level. The event and dashboard graphs use the updated record.

New events start with attendance closed. Use **Open** or **Close** in the event's **Actions** column to control student check-in and check-out. Staff can display the event QR while attendance is closed. Student QR check-ins are marked **Present** whenever attendance is open before the scheduled end. Staff-scanned check-ins use the grace period in **Settings**. Reopening keeps the original opening time. Submissions stop at the scheduled end.

For LAN testing with GPS on Windows, run `npm.cmd run dev:https` and open the HTTPS address it prints on port 3443. The script uses OpenSSL to create a certificate for the computer's LAN IP and uses the HTTPS address for generated QR codes. You can specify the address with `npm.cmd run dev:https -- -Address 192.168.254.102`. The script prints the path to `SG-Attendance-LAN-Root.cer`, the public certificate to trust on your test devices. The private keys live outside the project and XAMPP web directory.

On a hosted deployment, set `ATTENDANCE_QR_ORIGIN` to your public HTTPS origin if you want a single QR address. When unset, QR links use the same origin as the admin page that generated them.

When opening `next dev` through an ngrok tunnel or a custom hostname, add the host to `ATTENDANCE_DEV_ORIGINS` in `.env.local` and restart the dev server. Use hostnames without `https://` and separate multiple entries with commas. This setting allows Next.js development assets and hot reload from the tunnel address.

Student QR check-in and check-out require a location with a saved GPS pin and radius. In **Locations**, set the pin and radius, then select that location on the event. Students must open the attendance page over HTTPS on their phones and allow location access. The server checks their position against the current radius on every submission. If students move closer to the venue, they can tap **Refresh Location** and submit again. Student coordinates are used for the check and are not stored.

## Browser regression tests

Install Chromium with `npx.cmd playwright install chromium`, then run `npm.cmd run test:e2e`. Playwright builds the app and starts it on the local test port. To use an installed Chrome, set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to its executable path.

Set `ATTENDANCE_E2E_WRITE_FIXTURES=1` to run the authentication, QR, and GPS tests against the configured test Supabase database. These tests create uniquely named records and clean them up. The sign-in form check runs without the fixture flag.

To test an existing HTTPS preview, set `PLAYWRIGHT_BASE_URL` to its base address. The preview and test runner must use the same test database, and the preview's event QR origin must match that address. Set `PLAYWRIGHT_ANDROID_PROFILE=1` to run the QR student flow with a Pixel 7 viewport, touch input, and simulated location. A physical device check also verifies the camera, Android permissions, and a real GPS reading.

## Production

Set the same Supabase URL and session secret in the deployment environment. Run `npm.cmd run build`, then `npm.cmd start`. Use HTTPS for camera and Web NFC access away from localhost. Manual entry and keyboard-style USB RFID readers are also supported. Sign-in, record loading, and attendance recording require a working connection to Supabase.
#   s g q r a t t e n d a n c e  
 

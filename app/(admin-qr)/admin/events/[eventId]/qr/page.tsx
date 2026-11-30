import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { requireAdmin } from '@/admin-ui/access';
import { createEventQrLink, requireVisibleEvent } from '@/lib/data/events';
import { ApiError, id } from '@/lib/data/shared';
import { EventQrPage } from './EventQrPage';
import styles from './EventQrPage.module.css';

export const metadata: Metadata = { title: 'Event QR · SG Attendance' };

export default async function Page({ params, searchParams }: {
  params: Promise<{ eventId: string }>;
  searchParams: Promise<{ action?: string | string[] }>;
}) {
  const admin = await requireAdmin();
  const [{ eventId }, { action }] = await Promise.all([params, searchParams]);

  try {
    const event = await requireVisibleEvent(id(eventId, 'event ID'), admin);
    if (event.attendance_mode === 'event_qr') {
      return <EventQrPage title={event.title} eventId={event.id}
        initialAction={action === 'check_out' ? 'check_out' : 'check_in'}
        attendanceOpen={event.is_active && event.attendance_is_open && !event.attendance_closed}
        links={{
          check_in: createEventQrLink(event.id, 'check_in').url,
          check_out: createEventQrLink(event.id, 'check_out').url,
        }} />;
    }

    return <main className={styles.page}>
      <a className={styles.back} href="/admin/events">← Back to Events</a>
      <h1>{event.title}</h1>
      <p>This event uses staff scanning. Set the attendance mode to <strong>Students scan the event QR code</strong> to display its QR.</p>
      <a className={styles.button} href={`/admin/events?${new URLSearchParams({ edit: event.id })}`}>Edit attendance mode</a>
    </main>;
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 400 || error.status === 404) notFound();
      return <main className={styles.page}>
        <a className={styles.back} href="/admin/events">← Back to Events</a>
        <h1>Event QR unavailable</h1>
        <p role="alert">{error.message}</p>
      </main>;
    }
    throw error;
  }
}

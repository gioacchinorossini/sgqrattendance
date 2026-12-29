import Image from 'next/image';
import { campusDate, dateText } from '@/lib/client';
import styles from './EventOpening.module.css';

export type AttendanceEventHeading = {
  title: string;
  location: string | null;
  start_time: string;
  end_time: string;
};

const timeFormat = new Intl.DateTimeFormat('en', { timeStyle: 'short', timeZone: 'Asia/Manila' });

export function EventLogo({ intro = false }: { intro?: boolean }) {
  return <div className={intro ? styles.introLogo : styles.logo}>
    <Image src="/nsologo.jpg" alt={intro ? '' : 'CSA-B Nursing Student Organization'} width={92} height={92} loading="eager" fetchPriority="high" unoptimized />
  </div>;
}

export function EventOpening({ event, checkingOut, closedMessage, compact = false }: {
  event: AttendanceEventHeading;
  checkingOut: boolean;
  closedMessage?: string;
  compact?: boolean;
}) {
  const start = campusDate(event.start_time);
  const end = campusDate(event.end_time);
  const startIso = Number.isFinite(start?.getTime()) ? start.toISOString() : undefined;
  const endIso = Number.isFinite(end?.getTime()) ? end.toISOString() : undefined;
  const startDate = dateText(event.start_time, false);
  const sameDay = Boolean(startIso && endIso && startDate === dateText(event.end_time, false));
  const actionLabel = checkingOut ? 'Event Check-out' : 'Event Check-in';
  const timeRange = <>
    <time dateTime={startIso}>{sameDay ? timeFormat.format(start) : dateText(event.start_time)}</time>
    {' – '}
    <time dateTime={endIso}>{sameDay ? timeFormat.format(end) : dateText(event.end_time)}</time>
    {' '}<span className={styles.timeZone}>PHT</span>
  </>;

  if (compact) return <header className="scan-step-header">
    <div className="scan-step-header-content">
      <Image src="/nsologo.jpg" alt="" width={38} height={38} unoptimized />
      <div>
        <h1>{event.title}</h1>
        <p>{actionLabel}{event.location && ` · ${event.location}`}</p>
        <p>{sameDay && `${startDate} · `}{timeRange}</p>
      </div>
    </div>
  </header>;

  return (
    <header className={styles.opening}>
      <EventLogo />

      <div className={styles.eventCard}>
        <div className={styles.eventCardBody}>
          <div className={styles.badges}>
            <span className={closedMessage ? `${styles.actionBadge} ${styles.closedBadge}` : styles.actionBadge}>
              {!closedMessage && <span className={styles.actionDot} aria-hidden="true" />}
              {closedMessage ? 'Attendance closed' : actionLabel}
            </span>
          </div>

          <h1>{event.title}</h1>

          <div className={styles.metaGrid}>
            {sameDay && (
              <div className={styles.metaItem}>
                <span className={styles.metaIcon} aria-hidden="true">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="4" width="18" height="18" rx="2" />
                    <path d="M16 2v4M8 2v4M3 10h18" />
                  </svg>
                </span>
                <div>
                  <span className={styles.metaLabel}>Date</span>
                  <strong className={styles.metaValue}>{startDate}</strong>
                </div>
              </div>
            )}

            <div className={styles.metaItem}>
              <span className={styles.metaIcon} aria-hidden="true">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
              </span>
              <div>
                <span className={styles.metaLabel}>Time</span>
                <strong className={styles.metaValue}>{timeRange}</strong>
              </div>
            </div>

            {event.location && (
              <div className={`${styles.metaItem} ${styles.metaItemFull}`}>
                <span className={styles.metaIcon} aria-hidden="true">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
                    <circle cx="12" cy="10" r="3" />
                  </svg>
                </span>
                <div>
                  <span className={styles.metaLabel}>Venue</span>
                  <strong className={styles.metaValue}>{event.location}</strong>
                </div>
              </div>
            )}
          </div>
          {closedMessage && <p className={styles.closedMessage}>{closedMessage}</p>}
        </div>
      </div>
    </header>
  );
}

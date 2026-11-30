'use client';

import { useEffect, useRef, useState } from 'react';
import { EventQrCard, eventQrOptions } from '@/components/EventQrCard';
import styles from './EventQrPage.module.css';

const actionLabels = { check_in: 'Check-in', check_out: 'Check-out' };
type AttendanceAction = keyof typeof actionLabels;

export function EventQrPage({ eventId, title, initialAction, links, attendanceOpen }: {
  eventId: string;
  title: string;
  initialAction: AttendanceAction;
  links: Record<AttendanceAction, string>;
  attendanceOpen: boolean;
}) {
  const [action, setAction] = useState(initialAction);
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const [copyMessage, setCopyMessage] = useState('');
  const canvas = useRef<HTMLCanvasElement>(null);
  const link = links[action];

  useEffect(() => {
    let active = true;
    async function drawCode() {
      try {
        const { default: QRCode } = await import('qrcode');
        if (!active || !canvas.current) return;
        const href = new URL(link, window.location.origin).href;
        await QRCode.toCanvas(canvas.current, href, eventQrOptions);
        if (active) setUrl(href);
      } catch {
        if (active) setError('Unable to generate the QR code. Reload this page to try again.');
      }
    }
    void drawCode();
    return () => { active = false; };
  }, [link]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      setCopyMessage('Link copied.');
    } catch {
      setCopyMessage('Use your browser’s Copy link address option.');
    }
  }

  function downloadQr() {
    if (!canvas.current) return;
    const download = document.createElement('a');
    download.href = canvas.current.toDataURL('image/png');
    download.download = `event-${eventId}-${action.replace('_', '-')}-qr.png`;
    download.click();
  }

  return <main className={styles.page}>
    <header className={styles.header}>
      <a className={styles.back} href="/admin/events">← Back to Events</a>
      <label className={styles.action}>Attendance action
        <select value={action} onChange={event => {
          setUrl('');
          setError('');
          setCopyMessage('');
          setAction(event.target.value as AttendanceAction);
        }}>
          <option value="check_in">Check-in</option>
          <option value="check_out">Check-out</option>
        </select>
      </label>
      <p>Attendance is {attendanceOpen ? 'open' : 'closed'}.</p>
    </header>

    <EventQrCard canvas={canvas} title={title} url={url} error={error} caption={`${title} · ${actionLabels[action]}`} />

    <div className={styles.controls}>
      <button type="button" className={`${styles.button} ${styles.primary}`} disabled={!url} onClick={downloadQr}>Download PNG</button>
      <button type="button" className={styles.button} disabled={!url} onClick={copyLink}>Copy link</button>
      <button type="button" className={styles.button} disabled={!url} onClick={() => window.print()}>Print poster</button>
      {url && <a className={styles.button} href={url} target="_blank" rel="noreferrer">Open attendance page</a>}
      {copyMessage && <p role="status">{copyMessage}</p>}
    </div>
  </main>;
}

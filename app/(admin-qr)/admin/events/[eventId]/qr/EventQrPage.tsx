'use client';

import { useEffect, useRef, useState } from 'react';
import { EventQrCard, eventQrOptions } from '@/components/EventQrCard';
import { useEventQrAction } from '@/components/use-event-qr-action';
import type { EventScanAction } from '@/lib/session';
import { renderQrPoster } from './qr-poster';
import styles from './EventQrPage.module.css';

export function EventQrPage({ eventId, title, initialAction, link, attendanceOpen }: {
  eventId: string;
  title: string;
  initialAction: EventScanAction;
  link: string;
  attendanceOpen: boolean;
}) {
  const { action, saving, actionError, changeAction } = useEventQrAction(eventId, initialAction);
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const [copyMessage, setCopyMessage] = useState('');
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState('');
  const canvas = useRef<HTMLCanvasElement>(null);
  const logo = useRef<HTMLImageElement>(null);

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

  async function downloadPoster() {
    if (!canvas.current || !logo.current || !url || downloading) return;
    const qrCanvas = canvas.current;
    const logoImage = logo.current;
    setDownloading(true);
    setDownloadError('');
    try {
      await logoImage.decode();
      const poster = renderQrPoster(qrCanvas, logoImage, title, url);
      const download = document.createElement('a');
      download.href = poster.toDataURL('image/png');
      download.download = `event-${eventId}-attendance-poster.png`;
      download.click();
    } catch {
      setDownloadError('Unable to download the poster. Try again.');
    } finally {
      setDownloading(false);
    }
  }

  return <main className={styles.page}>
    <header className={styles.header}>
      <a className={styles.back} href="/admin/events">← Back to Events</a>
      <label className={styles.action}>Attendance action
        <select value={action} disabled={saving}
          onChange={event => changeAction(event.target.value as EventScanAction)}>
          <option value="check_in">Check-in</option>
          <option value="check_out">Check-out</option>
        </select>
      </label>
      {saving && <p role="status">Saving attendance action…</p>}
      {actionError && <p role="alert">{actionError}</p>}
      <p>Attendance is {attendanceOpen ? 'open' : 'closed'}.</p>
    </header>

    <EventQrCard canvas={canvas} logo={logo} title={title} url={url} error={error} caption={title} />

    <div className={styles.controls}>
      <button type="button" className={`${styles.button} ${styles.primary}`} disabled={!url || downloading} onClick={downloadPoster}>
        {downloading ? 'Preparing PNG…' : 'Download PNG'}
      </button>
      <button type="button" className={styles.button} disabled={!url} onClick={copyLink}>Copy link</button>
      <button type="button" className={styles.button} disabled={!url} onClick={() => window.print()}>Print poster</button>
      {url && <a className={styles.button} href={url} target="_blank" rel="noreferrer">Open attendance page</a>}
      {copyMessage && <p role="status">{copyMessage}</p>}
      {downloadError && <p role="alert">{downloadError}</p>}
    </div>
  </main>;
}

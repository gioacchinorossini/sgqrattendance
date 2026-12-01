'use client';

import { useEffect, useRef, useState } from 'react';
import { AdminDialog } from '@/admin-ui/dialog';
import { EventQrCard, eventQrOptions } from '@/components/EventQrCard';
import { useEventQrAction } from '@/components/use-event-qr-action';
import { dateText } from '@/lib/client';
import type { EventRecord } from '@/lib/data/events';
import type { EventScanAction } from '@/lib/session';
import { adminEventStatus } from './event-filters';
import styles from './EventQrDialog.module.css';

type EventQrDialogProps = { event: EventRecord; now: number; onClose: () => void };

export function EventQrDialog({ event, now, onClose }: EventQrDialogProps) {
  if (event.attendance_mode === 'staff_scan') {
    return <AdminDialog title={`Event QR · ${event.title}`} onClose={onClose}
      footer={<a className="btn btn-primary" href={`/admin/events?${new URLSearchParams({ edit: event.id })}`}>
        Edit attendance mode
      </a>}>
      <p className="mb-0">Staff scan students’ personal QR codes for this event. To display an event QR, set Attendance mode to <strong>Students scan the event QR code</strong>.</p>
    </AdminDialog>;
  }

  return <EventQrCodeDialog event={event} now={now} onClose={onClose} />;
}

function EventQrCodeDialog({ event, now, onClose }: EventQrDialogProps) {
  const { action, setAction, saving, actionError, changeAction } = useEventQrAction(event.id, event.attendance_qr_action);
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [copyMessage, setCopyMessage] = useState('');
  const canvas = useRef<HTMLCanvasElement>(null);
  const status = adminEventStatus(event, now);
  const open = event.attendance_is_open && (status === 'upcoming' || status === 'ongoing');

  useEffect(() => {
    const request = new AbortController();
    async function loadCode() {
      setUrl('');
      setCopyMessage('');
      setError('');
      try {
        const params = new URLSearchParams({ eventId: event.id });
        const [{ default: QRCode }, response] = await Promise.all([
          import('qrcode'), fetch(`/api/events/qr?${params}`, { signal: request.signal }),
        ]);
        const result = await response.json();
        if (!response.ok) throw new Error(result.message);
        if (!canvas.current || request.signal.aborted) return;
        const href = new URL(result.url, window.location.origin).href;
        await QRCode.toCanvas(canvas.current, href, eventQrOptions);
        if (!request.signal.aborted) {
          setAction(result.action);
          setUrl(href);
        }
      } catch (error) {
        if (!request.signal.aborted) setError(error instanceof Error ? error.message : 'Unable to generate the QR code.');
      }
    }
    void loadCode();
    return () => request.abort();
  }, [attempt, event.id, setAction]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      setCopyMessage('Link copied.');
    } catch {
      setCopyMessage('Use your browser’s Copy link address option.');
    }
  }

  return <AdminDialog id="eventQrModal" title={`Event QR · ${event.title}`} onClose={onClose} wide
    footer={<>
      <a className="btn btn-outline-secondary" href={`/admin/events/${event.id}/qr`}>
        Open QR page
      </a>
      {copyMessage && <small role="status">{copyMessage}</small>}
      {url && <>
        <button type="button" className="btn btn-outline-secondary" onClick={copyLink}>
          <i className="fas fa-copy me-2" aria-hidden="true" />Copy link
        </button>
        <a href={url} className="btn btn-primary" target="_blank" rel="noreferrer">Open attendance page</a>
      </>}
      {error && <button type="button" className="btn btn-outline-secondary" onClick={() => setAttempt(value => value + 1)}>Retry</button>}
    </>}>
    <div className={styles.layout}>
      <div>
        <label className={`form-label ${styles.action}`}>Attendance action
          <select className="form-select" value={action} disabled={!url || saving}
            onChange={event => changeAction(event.target.value as EventScanAction)}>
            <option value="check_in">Check-in</option>
            <option value="check_out">Check-out</option>
          </select>
        </label>
        {saving && <p className="small" role="status">Saving attendance action…</p>}
        {actionError && <p className="small text-danger" role="alert">{actionError}</p>}
        <div className="small text-muted">
          <div>Attendance is {open ? 'open' : 'closed'}.</div>
          <div>Scheduled end {dateText(event.end_time)} Philippine time.</div>
        </div>
      </div>
      <EventQrCard canvas={canvas} title={event.title} url={url} error={error} />
    </div>
  </AdminDialog>;
}

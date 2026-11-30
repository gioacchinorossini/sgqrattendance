'use client';

import { useEffect, useRef, useState } from 'react';
import { AdminDialog } from '@/admin-ui/dialog';
import { dateText } from '@/lib/client';
import type { EventRecord } from '@/lib/data/events';

export function EventQrDialog({ event, onClose }: { event: EventRecord; onClose: () => void }) {
  const [action, setAction] = useState('check_in');
  const [url, setUrl] = useState('');
  const [message, setMessage] = useState('Getting a QR code…');
  const [copyMessage, setCopyMessage] = useState('');
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const request = new AbortController();
    async function loadCode() {
      setUrl('');
      setCopyMessage('');
      setMessage('Getting a QR code…');
      try {
        const params = new URLSearchParams({ eventId: event.id, action });
        const [{ default: QRCode }, response] = await Promise.all([
          import('qrcode'), fetch(`/api/events/qr?${params}`, { signal: request.signal }),
        ]);
        const result = await response.json();
        if (!response.ok) throw new Error(result.message);
        if (!canvas.current || request.signal.aborted) return;
        const href = new URL(result.url, window.location.origin).href;
        await QRCode.toCanvas(canvas.current, href, { width: 300, margin: 4 });
        if (!request.signal.aborted) {
          setUrl(href);
          setMessage('');
        }
      } catch (error) {
        if (!request.signal.aborted) setMessage(error instanceof Error ? error.message : 'Unable to generate the QR code.');
      }
    }
    void loadCode();
    return () => request.abort();
  }, [action, event.id]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      setCopyMessage('Link copied.');
    } catch {
      setCopyMessage('Select the address to copy it.');
    }
  }

  return <AdminDialog id="eventQrModal" title={`Event QR · ${event.title}`} onClose={onClose}>
    <label className="form-label w-100">Attendance action
      <select className="form-select" value={action} onChange={event => setAction(event.target.value)}>
        <option value="check_in">Check-in</option>
        <option value="check_out">Check-out</option>
      </select>
    </label>
    <div className="text-center">
      <canvas ref={canvas} hidden={!url} aria-label={`Attendance QR for ${event.title}`} />
      {message && <p role="status">{message}</p>}
      {url && <div className="mt-2 p-2 border rounded bg-light d-flex flex-column align-items-center gap-2">
        <a href={url} className="small text-break" target="_blank" rel="noreferrer">{url}</a>
        <button type="button" className="btn btn-sm btn-outline-secondary" onClick={copyLink}>Copy link</button>
        {copyMessage && <small role="status">{copyMessage}</small>}
      </div>}
      {url && <p className="small text-muted mt-2 mb-0">Attendance closes {dateText(event.end_time)} Philippine time.</p>}
    </div>
  </AdminDialog>;
}

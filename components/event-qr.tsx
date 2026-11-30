'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { QRCodeSVG } from 'qrcode.react';
import { api } from '../lib/client';
import { eventAttendancePath, eventCodeFromScan } from '../lib/event-attendance-link';
import { Camera } from './attendance';
import { Dialog, Field, Notice } from './common';

export function ScanEventQr({ event, close }) {
  const [scanning, setScanning] = useState(true);
  const [invalid, setInvalid] = useState(false);
  const router = useRouter();

  function scan(value: string) {
    setScanning(false);
    const code = eventCodeFromScan(value);
    if (code) router.push(eventAttendancePath(code) + '&' + new URLSearchParams({ eventId: String(event.id) }));
    else setInvalid(true);
  }

  return <Dialog title={'Scan QR · ' + event.title} onClose={close}>
    <div className="stack">
      <p>Point your camera at the QR code displayed by event staff.</p>
      {scanning && <Camera onCode={scan} />}
      {invalid && <Notice error>Scan an event attendance QR code.</Notice>}
      {invalid && <button className="secondary" onClick={() => { setInvalid(false); setScanning(true); }}>Try again</button>}
    </div>
  </Dialog>;
}

const actions = [{ value: 'check_in', text: 'Check-in' }, { value: 'check_out', text: 'Check-out' }];

export function ShowEventQr({ event, close }) {
  const [action, setAction] = useState('check_in');
  const [result, setResult] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    let timer;
    async function refresh() {
      try {
        const { url } = await api('events/qr', undefined, { eventId: event.id, action });
        if (active) {
          setResult({ action, url: new URL(url, window.location.origin).href });
          setCopied(false);
        }
      } catch (error) {
        if (active) setResult({ action, error: error.message });
      } finally {
        if (active) timer = setTimeout(refresh, 45000);
      }
    }
    refresh();
    return () => { active = false; clearTimeout(timer); };
  }, [event.id, action]);

  const current = result?.action === action ? result : null;
  async function copyLink() {
    if (!current?.url) return;
    try {
      await navigator.clipboard.writeText(current.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard may be unavailable outside secure contexts.
    }
  }

  return <Dialog title={'Event QR · ' + event.title} onClose={close}>
    <div className="stack">
      <Field label="Attendance action" value={action} options={actions} onChange={event => { setResult(null); setAction(event.target.value); }} />
      <div className="qr-card">
        {current?.url ? <>
          <QRCodeSVG value={current.url} size={300} marginSize={4} title="Event attendance QR" />
          <div className="qr-link-box">
            <a href={current.url} target="_blank" rel="noopener noreferrer">{current.url}</a>
            <button type="button" className="secondary" onClick={copyLink}>
              {copied ? 'Copied!' : 'Copy link'}
            </button>
          </div>
        </> :
          <Notice error={Boolean(current?.error)}>{current?.error || 'Getting a QR code…'}</Notice>}
        <p>Students can scan with their phone camera to open the attendance form.</p>
      </div>
    </div>
  </Dialog>;
}

'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { QRCodeSVG } from 'qrcode.react';
import { api } from '../lib/client';
import type { EventScanAction } from '../lib/session';
import { eventAttendancePath, eventCodeFromScan } from '../lib/event-attendance-link';
import { Camera } from './attendance';
import { Dialog, Field, Notice } from './common';
import { useEventQrAction } from './use-event-qr-action';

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
  const { action, setAction, saving, actionError, changeAction } = useEventQrAction(event.id, event.attendance_qr_action ?? 'check_in');
  const [url, setUrl] = useState('');
  const [loadError, setLoadError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadCode() {
      try {
        const result = await api<{ url: string; action: EventScanAction }>('events/qr', undefined, { eventId: event.id });
        if (active) {
          setAction(result.action);
          setUrl(new URL(result.url, window.location.origin).href);
        }
      } catch (error) {
        if (active) setLoadError(error instanceof Error ? error.message : 'Unable to load the QR code.');
      }
    }
    void loadCode();
    return () => { active = false; };
  }, [event.id, setAction]);

  async function copyLink() {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard may be unavailable outside secure contexts.
    }
  }

  return <Dialog title={'Event QR · ' + event.title} onClose={close}>
    <div className="stack">
      <Field label="Attendance action" value={action} options={actions} disabled={!url || saving}
        onChange={event => changeAction(event.target.value as EventScanAction)} />
      {saving && <p role="status">Saving attendance action…</p>}
      {actionError && <Notice error>{actionError}</Notice>}
      <div className="qr-card">
        {url ? <>
          <QRCodeSVG value={url} size={300} marginSize={4} title="Event attendance QR" />
          <div className="qr-link-box">
            <a href={url} target="_blank" rel="noopener noreferrer">{url}</a>
            <button type="button" className="secondary" onClick={copyLink}>
              {copied ? 'Copied!' : 'Copy link'}
            </button>
          </div>
        </> :
          <Notice error={Boolean(loadError)}>{loadError || 'Getting a QR code…'}</Notice>}
        <p>Students can scan with their phone camera to open the attendance form.</p>
      </div>
    </div>
  </Dialog>;
}

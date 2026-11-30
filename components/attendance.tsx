'use client';

import { useEffect, useRef, useState } from 'react';
import { api, attendanceStudentKey, dateText, downloadCsv, eventStatus, label, statuses } from '../lib/client';
import { Dialog, Feedback, Field, Notice, ResourceState, Status, Table, formValues, useAction, useResource } from './common';

type NfcReading = Event & { message: { records: Array<{ recordType: string; data: DataView; encoding?: string }> } };
type NfcReader = new () => EventTarget & { scan(options: { signal: AbortSignal }): Promise<void> };

const eventOptions = events => events.map(event => ({
  value: event.id, text: event.title + ' · ' + dateText(event.start_time, false),
}));

export function Attendance({ user, events, initialEvent }) {
  const [eventId, setEventId] = useState(initialEvent);
  const [current, setCurrent] = useState(null);
  const [filter, setFilter] = useState('');
  const [selection, setSelection] = useState('');
  const action = useAction();
  const student = user.role === 'student';
  const admin = user.role === 'admin';
  const records = useResource(student ? 'attendance/list_by_user' :
    eventId ? 'attendance/list_by_event' : admin ? 'attendance/list_recent' : '',
    !student && eventId ? { eventId } : undefined);
  const allRecords = records.data?.attendances ?? [];
  const options = new Map<string, string>(allRecords.map(record => student
    ? [record.eventId, record.eventTitle]
    : [attendanceStudentKey(record), record.studentName + ' · ' + (record.studentNumber || record.studentId)]));
  const selected = options.has(selection) ? selection : '';
  const rows = allRecords.filter(record => (!filter || record.status === filter) &&
    (!selected || (student ? record.eventId : attendanceStudentKey(record)) === selected));
  const firstColumn = student ? { title: 'Event', render: row => row.eventTitle } :
    { title: 'Student', render: row => row.studentName };
  const columns = [
    firstColumn,
    ...(!student && !eventId ? [{ title: 'Event', render: row => events.find(event => event.id === row.eventId)?.title ?? row.eventId }] : []),
    { title: 'Section', render: row => row.section || '—' },
    { title: 'Check-in', render: row => dateText(row.checkInTime) },
    { title: 'Check-out', render: row => dateText(row.checkOutTime) },
    { title: 'Status', render: row => <Status value={row.status} /> },
    { title: 'Notes', render: row => row.notes || '—' },
    ...(admin ? [{ title: 'Actions', render: row => <button className="secondary" onClick={() => setCurrent(row)}>Edit</button> }] : []),
  ];

  async function markAbsent() {
    const confirmed = window.confirm('Mark eligible students with no attendance record absent for this event?');
    if (!confirmed) return;
    if (await action.run(() => api('attendance/mark_absent', { eventId }), data => data.message)) records.reload();
  }

  function exportRecords() {
    const headers = columns.filter(column => column.title !== 'Actions').map(column => column.title);
    downloadCsv('attendance' + (eventId ? '-' + eventId : ''), headers, rows.map(row => [
      firstColumn.render(row),
      ...(!student && !eventId ? [columns[1].render(row)] : []),
      row.section, row.checkInTime, row.checkOutTime, label(row.status), row.notes,
    ]));
  }

  return <section>
    <div className="toolbar">
      {!student && <Field label="Event" options={eventOptions(events)} optionalLabel={admin ? 'Recent attendance' : 'Select an event'}
        value={eventId} onChange={event => { setEventId(event.target.value); setSelection(''); }} />}
      <Field label={student ? 'Event' : 'Student'}
        options={[...options].map(([value, text]) => ({ value, text }))}
        optionalLabel={student ? 'All events' : 'All students'} value={selected} onChange={event => setSelection(event.target.value)} />
      <Field label="Status" options={statuses} optionalLabel="All statuses" value={filter} onChange={event => setFilter(event.target.value)} />
    </div>
    <div className="button-row section-actions">
      <button className="secondary" disabled={!rows.length} onClick={exportRecords}>Export CSV</button>
      {admin && eventId && <button className="secondary" disabled={action.busy} onClick={markAbsent}>Mark absences</button>}
    </div>
    <Feedback action={action} />
    <ResourceState resource={records} />
    {records.data ? <Table rows={rows} columns={columns} empty="No attendance records match your filters." /> :
      !student && !admin && !eventId && <p className="empty">Choose an event to view its attendance.</p>}
    {current && <AttendanceEdit record={current} close={() => setCurrent(null)} reload={records.reload} />}
  </section>;
}

function AttendanceEdit({ record, close, reload }) {
  const action = useAction();
  async function save(event) {
    const values = formValues(event);
    if (await action.run(() => api('attendance/update', { ...values, id: record.id }))) { reload(); close(); }
  }
  async function remove() {
    if (!window.confirm('Delete this attendance record?')) return;
    if (await action.run(() => api('attendance/delete', { attendanceId: record.id }))) { reload(); close(); }
  }
  return <Dialog title="Edit attendance" onClose={close}>
    <p className="muted">{record.studentName}</p>
    <form className="stack" onSubmit={save}>
      <Field label="Status" name="status" options={statuses} defaultValue={record.status} required />
      <Field label="Notes" name="notes" type="textarea" defaultValue={record.notes ?? ''} />
      <Feedback action={action} />
      <div className="button-row spread"><button className="danger" type="button" onClick={remove} disabled={action.busy}>Delete record</button>
        <button className="primary" disabled={action.busy}>Save changes</button></div>
    </form>
  </Dialog>;
}

function parseCode(raw) {
  const value = raw.trim();
  for (const decode of [text => text, text => atob(text)]) {
    try {
      const code = JSON.parse(decode(value));
      if (code?.studentId) return { studentId: String(code.studentId), eventId: code.eventId ? String(code.eventId) : '' };
    } catch {
      // The legacy scanners accept both raw JSON and base64 JSON.
    }
  }
  if (/^(?:[0-9]+|[0-9]{2}-[0-9]{4}-[0-9]{3})$/.test(value)) return { studentId: value, eventId: '' };
  throw new Error('Enter a valid student ID or scan a QR code from QR Attendance.');
}

export function Scanner({ events, initialEvent }) {
  const [eventId, setEventId] = useState(initialEvent);
  const [value, setValue] = useState('');
  const [camera, setCamera] = useState(false);
  const [nfc, setNfc] = useState(false);
  const [nfcError, setNfcError] = useState('');
  const [record, setRecord] = useState(null);
  const inflight = useRef(false);
  const liveSubmit = useRef(null);
  const action = useAction();
  const active = events.filter(event => event.is_active && event.attendance_mode !== 'event_qr');

  async function submit(raw) {
    if (inflight.current) return;
    inflight.current = true;
    setRecord(null);
    try {
      const result = await action.run(async () => {
        const code = parseCode(raw);
        const id = code.eventId || eventId;
        if (!id) throw new Error('Select an event for this student QR code or ID.');
        if (code.eventId && eventId && code.eventId !== eventId) throw new Error('This QR code belongs to a different event.');
        if (!active.some(event => event.id === id)) throw new Error('This event is unavailable for scanning.');
        const qrCodeData = btoa(JSON.stringify({ studentId: code.studentId, eventId: id }));
        return api('attendance/mark', { eventId: id, studentId: code.studentId, qrCodeData });
      }, data => data.action === 'check_out' ? 'Check-out recorded.' : 'Check-in recorded.');
      if (result) {
        setRecord(result.attendance);
        setValue('');
      }
    } finally {
      inflight.current = false;
    }
  }
  liveSubmit.current = submit;

  useEffect(() => {
    if (!nfc) return;
    const abort = new AbortController();
    const Reader = (window as Window & { NDEFReader?: NfcReader }).NDEFReader;
    if (!Reader) return;
    const reader = new Reader();
    function onRead(event: Event) {
      const record = (event as NfcReading).message.records.find(item => item.recordType === 'text');
      if (!record?.data) { setNfcError('This NFC tag has no student ID text record.'); return; }
      setNfc(false);
      liveSubmit.current(new TextDecoder(record.encoding || 'utf-8').decode(record.data));
    }
    reader.addEventListener('reading', onRead);
    reader.scan({ signal: abort.signal }).catch(error => {
      if (abort.signal.aborted) return;
      setNfcError(error.message);
      setNfc(false);
    });
    return () => {
      abort.abort();
      reader.removeEventListener('reading', onRead);
    };
  }, [nfc]);

  return <section className="card scanner">
    <Field label="Event" options={eventOptions(active)} optionalLabel="Use event from QR code" value={eventId}
      onChange={event => setEventId(event.target.value)} />
    <div className="button-row">
      <button className="secondary" disabled={action.busy} onClick={() => { setNfc(false); setCamera(!camera); }}>
        {camera ? 'Stop camera' : 'Start camera'}
      </button>
      <button className="secondary" disabled={action.busy} onClick={() => {
        setCamera(false);
        setNfcError('');
        if (!('NDEFReader' in window)) { setNfcError('Use the student ID field with a keyboard-style RFID reader.'); return; }
        setNfc(!nfc);
      }}>{nfc ? 'Stop NFC' : 'Read NFC tag'}</button>
    </div>
    {camera && <Camera onCode={code => { setCamera(false); submit(code); }} />}
    {nfc && <Notice>Hold the student tag near the NFC reader.</Notice>}
    <Notice error>{nfcError}</Notice>
    <form className="stack" onSubmit={event => { event.preventDefault(); submit(value); }}>
      <Field label="Student ID or QR payload" value={value} onChange={event => setValue(event.target.value)}
        placeholder="Scan with a USB reader, enter an ID, or paste a QR payload" required />
      <button className="primary" disabled={action.busy}>{action.busy ? 'Recording…' : 'Record attendance'}</button>
    </form>
    <Feedback action={action} />
    {record && <div className="scan-result"><strong>{record.studentName}</strong><Status value={record.status} />
      <p>In {dateText(record.checkInTime)} · Out {dateText(record.checkOutTime)}</p></div>}
  </section>;
}

export function Camera({ onCode }) {
  const video = useRef(null);
  const latest = useRef(onCode);
  const [error, setError] = useState('');
  latest.current = onCode;

  useEffect(() => {
    let active = true;
    let stream;
    let frame;
    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera access requires localhost or HTTPS.');
      const jsQR = (await import('jsqr')).default;
      if (!active) return;
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      if (!active) { stream.getTracks().forEach(track => track.stop()); return; }
      const element = video.current;
      element.srcObject = stream;
      await element.play();
      if (!active) return;
      const canvas = document.createElement('canvas');
      const context = canvas.getContext('2d', { willReadFrequently: true });
      function scan() {
        if (!active) return;
        if (element.readyState >= 2 && element.videoWidth) {
          canvas.width = Math.min(640, element.videoWidth);
          canvas.height = Math.round(element.videoHeight * canvas.width / element.videoWidth);
          context.drawImage(element, 0, 0, canvas.width, canvas.height);
          const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
          const code = jsQR(pixels.data, pixels.width, pixels.height);
          if (code?.data) { latest.current(code.data); return; }
        }
        frame = requestAnimationFrame(scan);
      }
      scan();
    }
    start().catch(error => {
      stream?.getTracks().forEach(track => track.stop());
      if (active) setError(error.message || 'Camera could not be started.');
    });
    return () => {
      active = false;
      if (frame !== undefined) cancelAnimationFrame(frame);
      stream?.getTracks().forEach(track => track.stop());
    };
  }, []);

  return error ? <Notice error>{error}</Notice> : <video ref={video} className="camera" muted playsInline aria-label="Attendance QR scanner camera" />;
}

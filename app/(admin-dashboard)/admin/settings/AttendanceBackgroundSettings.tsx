'use client';

import Image from 'next/image';
import { useState, useTransition, type FormEvent } from 'react';
import { attendanceBackgroundLimit, attendanceBackgroundTypes } from '@/lib/attendance-background';

export function AttendanceBackgroundSettings({ initialUrl }: { initialUrl: string }) {
  const [currentUrl, setCurrentUrl] = useState(initialUrl);
  const [feedback, setFeedback] = useState<{ message: string; error?: boolean } | null>(null);
  const [pending, startUpload] = useTransition();

  function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const file = new FormData(form).get('background');
    if (!(file instanceof File) || !file.size || !attendanceBackgroundTypes.includes(file.type)) {
      setFeedback({ message: 'Choose a JPEG, PNG, or WebP image.', error: true });
      return;
    }
    if (file.size > attendanceBackgroundLimit) {
      setFeedback({ message: 'Choose an image up to 5 MB.', error: true });
      return;
    }

    setFeedback(null);
    startUpload(async () => {
      try {
        const response = await fetch('/api/attendance-background', { method: 'PUT', body: file });
        const result = await response.json();
        if (!response.ok) {
          setFeedback({ message: result.error, error: true });
          return;
        }
        setCurrentUrl(result.url);
        setFeedback({ message: 'Attendance background updated.' });
        form.reset();
      } catch {
        setFeedback({ message: 'Unable to upload the background. Try again.', error: true });
      }
    });
  }

  return <section className="card cabecs-home-card mt-3">
    <h2 className="card-header">Attendance Background</h2>
    <div className="card-body cabecs-form-stack">
      <figure className="m-0">
        <figcaption className="small text-muted mb-2">Phone preview</figcaption>
        <Image src={currentUrl} alt="Current attendance page background" width={180} height={390} unoptimized
          className="img-fluid rounded" style={{ width: 'min(100%, 180px)', aspectRatio: '9 / 19.5', objectFit: 'cover', objectPosition: 'center' }} />
      </figure>
      <form className="cabecs-form-stack" onSubmit={upload}>
        <label className="form-label mb-0">Background image
          <input className="form-control" type="file" name="background" accept={attendanceBackgroundTypes.join(',')}
            required disabled={pending} aria-describedby="attendanceBackgroundHint" />
        </label>
        <p className="text-muted small mb-0" id="attendanceBackgroundHint">JPEG, PNG, or WebP up to 5 MB.</p>
        {feedback && <p className={`alert alert-${feedback.error ? 'danger' : 'success'} mb-0`}
          role={feedback.error ? 'alert' : 'status'}>{feedback.message}</p>}
        <div><button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? 'Uploading…' : 'Upload background'}
        </button></div>
      </form>
    </div>
  </section>;
}

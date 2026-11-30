'use client';

import Image from 'next/image';
import type { Ref } from 'react';
import type { QRCodeRenderersOptions } from 'qrcode';
import styles from './EventQrCard.module.css';

export const eventQrOptions = {
  width: 480,
  margin: 4,
  color: { dark: '#dc2626', light: '#ffffff' },
  errorCorrectionLevel: 'H',
} satisfies QRCodeRenderersOptions;

export function EventQrCard({ canvas, logo, title, url, error, caption }: {
  canvas: Ref<HTMLCanvasElement>;
  logo?: Ref<HTMLImageElement>;
  title: string;
  url: string;
  error: string;
  caption?: string;
}) {
  return <div className={styles.card}>
    <div className={styles.logo}>
      <Image ref={logo} src="/sg-logo.png" alt="" width={64} height={64} unoptimized />
    </div>
    <span className={styles.badge}>Student Government</span>
    {caption && <h1 className={styles.caption}>{caption}</h1>}
    <div className={styles.frame}>
      <canvas ref={canvas} hidden={!url} role="img" aria-label={`Attendance QR for ${title}`} />
      {!url && (error
        ? <p className={styles.error} role="alert">{error}</p>
        : <p role="status">Getting a QR code…</p>)}
    </div>
    {url && <a href={url} title={url} className={styles.link} target="_blank" rel="noreferrer">{url}</a>}
  </div>;
}

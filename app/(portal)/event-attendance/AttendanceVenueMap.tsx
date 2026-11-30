'use client';

import { useEffect, useRef, useState } from 'react';
import type { CircleMarker, Map as LeafletMap } from 'leaflet';
import type { EventVenue } from '@/lib/data/event-venue';
import 'leaflet/dist/leaflet.css';
import styles from './AttendanceVenueMap.module.css';

const dateFormat = new Intl.DateTimeFormat('en-PH', { dateStyle: 'medium', timeZone: 'Asia/Manila' });
const timeFormat = new Intl.DateTimeFormat('en-PH', { timeStyle: 'medium', timeZone: 'Asia/Manila' });

export function AttendanceVenueMap({ venue, position }: {
  venue: EventVenue | null;
  position: { latitude: number; longitude: number } | null;
}) {
  const container = useRef<HTMLDivElement>(null);
  const [mapLayers, setMapLayers] = useState<{ map: LeafletMap; studentMarker: CircleMarker } | null>(null);
  const [mapError, setMapError] = useState('');
  const [time, setTime] = useState<Date | null>(null);

  useEffect(() => {
    setTime(new Date());
    const timer = window.setInterval(() => setTime(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!venue) return;
    const { latitude, longitude, radius_meters } = venue;
    let active = true;
    let map: LeafletMap | undefined;
    let observer: ResizeObserver | undefined;

    async function showVenue() {
      try {
        const { default: L } = await import('leaflet');
        if (!active || !container.current) return;
        const center = L.latLng(latitude, longitude);
        const preview = L.map(container.current, { scrollWheelZoom: false, dragging: false }).setView(center, 15);
        map = preview;
        const radius = L.circle(center, {
          radius: radius_meters, color: '#b42318', weight: 2, fillOpacity: 0.13, interactive: false,
        }).addTo(preview);
        preview.fitBounds(radius.getBounds(), { padding: [32, 32], maxZoom: 18 });
        const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
          referrerPolicy: 'strict-origin',
        });
        tiles.on('tileerror', () => { if (active) setMapError('Map tiles could not load.'); });
        tiles.on('tileload', () => { if (active) setMapError(''); });
        tiles.addTo(preview);
        L.marker(center, {
          icon: L.divIcon({ className: styles.pin, iconSize: [24, 24], iconAnchor: [12, 24] }),
          title: 'Event venue', keyboard: false, interactive: false,
        }).addTo(preview);
        const studentMarker = L.circleMarker(center, {
          radius: 7, color: '#fff', weight: 2, fillColor: '#792e4b', fillOpacity: 1, interactive: false,
        });
        setMapLayers({ map: preview, studentMarker });
        if (typeof ResizeObserver !== 'undefined') {
          observer = new ResizeObserver(() => preview.invalidateSize({ pan: false }));
          observer.observe(container.current);
        }
      } catch {
        if (active) setMapError('Venue map could not start.');
      }
    }

    void showVenue();
    return () => {
      active = false;
      observer?.disconnect();
      map?.remove();
    };
  }, [venue]);

  useEffect(() => {
    if (!mapLayers) return;
    const { map, studentMarker } = mapLayers;
    if (position) studentMarker.setLatLng([position.latitude, position.longitude]).addTo(map);
    else studentMarker.remove();
  }, [mapLayers, position]);

  return <div className={styles.frame}>
    {venue && <div ref={container} className={styles.map} role="region" aria-label={`Venue map with a ${venue.radius_meters} meter attendance radius`} />}
    {time && <div className={styles.clock}>
      <span>{dateFormat.format(time)}</span>
      <time dateTime={time.toISOString()}>{timeFormat.format(time)}</time>
    </div>}
    {(!venue || mapError) && <p className={styles.message} role="status">
      {venue ? mapError : 'The event has no saved GPS pin and radius.'}
    </p>}
  </div>;
}

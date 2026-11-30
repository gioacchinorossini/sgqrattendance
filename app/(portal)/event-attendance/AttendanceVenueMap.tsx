'use client';

import { useEffect, useRef, useState } from 'react';
import type { Circle, CircleMarker, FitBoundsOptions, LatLngTuple, Map as LeafletMap } from 'leaflet';
import type { EventVenue } from '@/lib/data/event-venue';
import 'leaflet/dist/leaflet.css';
import styles from './AttendanceVenueMap.module.css';

const dateFormat = new Intl.DateTimeFormat('en-PH', { dateStyle: 'medium', timeZone: 'Asia/Manila' });
const timeFormat = new Intl.DateTimeFormat('en-PH', { timeStyle: 'medium', timeZone: 'Asia/Manila' });
const fitOptions: FitBoundsOptions = { paddingTopLeft: [26, 68], paddingBottomRight: [26, 58], maxZoom: 18 };

export type AttendancePosition = { latitude: number; longitude: number; accuracy: number };

type MapLayers = { map: LeafletMap; venueRadius: Circle; studentAccuracy: Circle; studentMarker: CircleMarker };

export function AttendanceVenueMap({ venue, position }: {
  venue: EventVenue | null;
  position: AttendancePosition | null;
}) {
  const container = useRef<HTMLDivElement>(null);
  const [mapLayers, setMapLayers] = useState<MapLayers | null>(null);
  const [mapError, setMapError] = useState('');
  const [time, setTime] = useState<Date | null>(null);
  const accuracy = position && Number.isFinite(position.accuracy) && position.accuracy > 0 ? position.accuracy : null;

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
        const venueRadius = L.circle(center, {
          radius: radius_meters, color: '#b42318', weight: 2, fillOpacity: 0.13, interactive: false,
        }).addTo(preview);
        preview.fitBounds(venueRadius.getBounds(), fitOptions);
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
        const studentAccuracy = L.circle(center, {
          radius: 0, color: '#792e4b', weight: 2, dashArray: '5 4', fillOpacity: 0.18, interactive: false,
        });
        setMapLayers({ map: preview, venueRadius, studentAccuracy, studentMarker });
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
    const { map, venueRadius, studentAccuracy, studentMarker } = mapLayers;
    if (!map.hasLayer(venueRadius)) return;
    const point: LatLngTuple | null = position ? [position.latitude, position.longitude] : null;
    if (point && accuracy) studentAccuracy.setLatLng(point).setRadius(accuracy).addTo(map);
    else studentAccuracy.remove();
    if (point) studentMarker.setLatLng(point).addTo(map).bringToFront();
    else studentMarker.remove();

    function fitVisibleLocations() {
      const bounds = venueRadius.getBounds();
      if (point) bounds.extend(point);
      if (map.hasLayer(studentAccuracy)) bounds.extend(studentAccuracy.getBounds());
      map.fitBounds(bounds, fitOptions);
    }

    fitVisibleLocations();
    map.on('resize', fitVisibleLocations);
    return () => { map.off('resize', fitVisibleLocations); };
  }, [mapLayers, position, accuracy]);

  return <div className={styles.frame}>
    {venue && <div ref={container} className={styles.map} role="region" aria-label={`Venue map with a ${venue.radius_meters} meter attendance radius`} />}
    {time && <div className={styles.clock}>
      <span>{dateFormat.format(time)}</span>
      <time dateTime={time.toISOString()}>{timeFormat.format(time)}</time>
    </div>}
    {venue && <ul className={styles.legend} aria-label="Map legend">
      <li><i className={styles.venueKey} aria-hidden="true" />Venue radius · {venue.radius_meters} m</li>
      {position && <li><i className={styles.locationKey} aria-hidden="true" />
        {accuracy ? `Your location · ±${Math.max(1, Math.round(accuracy))} m accuracy` : 'Your location'}
      </li>}
    </ul>}
    {(!venue || mapError) && <p className={styles.message} role="status">
      {venue ? mapError : 'The event has no saved GPS pin and radius.'}
    </p>}
  </div>;
}

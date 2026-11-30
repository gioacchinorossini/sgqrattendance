'use client';

import { useEffect, useId, useRef, useState } from 'react';
import type { Chart } from 'chart.js';

export function EventAttendanceChart({ title, counts, colors }: {
  title: string;
  counts: [string, number][];
  colors: string | string[];
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const summaryId = useId();
  const [failed, setFailed] = useState(false);
  const hasAttendance = counts.some(([, count]) => count > 0);

  useEffect(() => {
    const element = canvas.current;
    if (!element || !hasAttendance) return;
    let cancelled = false;
    let chart: Chart<'bar'> | undefined;
    void import('chart.js/auto').then(({ default: Chart }) => {
      if (cancelled) return;
      chart = new Chart(element, {
        type: 'bar',
        data: {
          labels: counts.map(([name]) => name),
          datasets: [{
            label: 'Attendees', data: counts.map(([, count]) => count), backgroundColor: colors,
            borderRadius: 4, maxBarThickness: 42,
          }],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: false,
          plugins: { legend: { display: false } },
          scales: {
            x: { grid: { display: false }, ticks: { autoSkip: false, maxRotation: 45 } },
            y: { beginAtZero: true, ticks: { precision: 0, maxTicksLimit: 6 } },
          },
        },
      });
    }).catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; chart?.destroy(); };
  }, [counts, colors, hasAttendance]);

  return <section className="card cabecs-home-card mb-0">
    <h3 className="card-header">{title}</h3>
    <div className="card-body">
      {!hasAttendance ? <p className="text-muted mb-0">No attendance to show.</p> : <>
        {!failed && <div className="event-attendance-chart-scroll">
          <div className="event-attendance-chart" style={{ minWidth: counts.length > 7 ? counts.length * 52 : undefined }}>
            <canvas ref={canvas} role="img" aria-label={`${title} attendance chart`} aria-describedby={summaryId} />
          </div>
        </div>}
        <ul className={failed ? 'mb-0' : 'visually-hidden'} id={summaryId}>
          {counts.map(([name, count]) => <li key={name}>{name}: {count}</li>)}
        </ul>
      </>}
    </div>
  </section>;
}

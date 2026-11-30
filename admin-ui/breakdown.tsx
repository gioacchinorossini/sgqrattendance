import type { AttendanceRecord } from '@/lib/data/attendance';

export function attendanceCounts(records: AttendanceRecord[], field: 'department' | 'course' | 'yearLevel', known: readonly string[] = []): [string, number][] {
  const counts = new Map(known.map(value => [value, 0]));
  for (const record of records) {
    if (!record.status || record.status === 'absent') continue;
    const value = record[field] || 'Unknown';
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  const categories = [...known, ...[...counts.keys()].filter(value => !known.includes(value)).sort((a, b) => a.localeCompare(b))];
  return categories.map(value => [value, counts.get(value) ?? 0]);
}

export function AttendanceBreakdown({ title, counts }: { title: string; counts: [string, number][] }) {
  const max = Math.max(1, ...counts.map(([, count]) => count));
  return <section className="card cabecs-home-card mb-0">
    <h3 className="card-header">{title}</h3>
    <div className="card-body">
      {counts.map(([label, count]) => <div key={label} className="mb-2">
        <div className="d-flex justify-content-between gap-2"><span>{label}</span><strong>{count}</strong></div>
        <div className="progress" style={{ height: 6 }} aria-hidden="true">
          <div className="progress-bar" style={{ width: `${count / max * 100}%` }} />
        </div>
      </div>)}
      {!counts.length && <p className="text-muted mb-0">No attendance to show.</p>}
    </div>
  </section>;
}

import { campusDate } from '@/lib/client';
import type { EventRecord } from '@/lib/data/events';

export const sortOptions = {
  latest: 'Start time — newest first',
  oldest: 'Start time — oldest first',
  created_newest: 'Created — newest first',
  created_oldest: 'Created — oldest first',
  title_asc: 'Title — A to Z',
  title_desc: 'Title — Z to A',
  location_asc: 'Location — A to Z',
  location_desc: 'Location — Z to A',
  status: 'Status — ongoing, upcoming, completed',
};

type Sort = keyof typeof sortOptions;
export type EventFilterValues = { status: string; location: string; organizer: string; fromDate: string; toDate: string; sort: Sort };
export const defaultEventFilters: EventFilterValues = { status: '', location: '', organizer: '', fromDate: '', toDate: '', sort: 'latest' };

export function adminEventStatus(event: EventRecord, now: number) {
  if (!event.is_active) return 'inactive';
  if (now < timestamp(event.start_time)) return 'upcoming';
  if (now >= timestamp(event.end_time)) return 'completed';
  return 'ongoing';
}

function timestamp(value: string | null) {
  return campusDate(value)?.getTime() || 0;
}

export function filteredEvents(events: EventRecord[], filters: EventFilterValues, now: number) {
  const start = (a: EventRecord, b: EventRecord) => timestamp(a.start_time) - timestamp(b.start_time);
  const created = (a: EventRecord, b: EventRecord) => timestamp(a.created_at) - timestamp(b.created_at);
  const title = (a: EventRecord, b: EventRecord) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base' });
  const location = (a: EventRecord, b: EventRecord) => (a.location ?? '').localeCompare(b.location ?? '', undefined, { sensitivity: 'base' });
  const rank = { ongoing: 0, upcoming: 1, completed: 2, inactive: 3 };
  const sorters: Record<Sort, (a: EventRecord, b: EventRecord) => number> = {
    latest: (a, b) => start(b, a), oldest: start,
    created_newest: (a, b) => created(b, a), created_oldest: created,
    title_asc: title, title_desc: (a, b) => title(b, a),
    location_asc: location, location_desc: (a, b) => location(b, a),
    status: (a, b) => rank[adminEventStatus(a, now)] - rank[adminEventStatus(b, now)],
  };

  return events.filter(event => {
    const date = event.start_time.slice(0, 10);
    return (!filters.status || adminEventStatus(event, now) === filters.status) &&
      (!filters.location || event.location?.trim().toLowerCase() === filters.location.toLowerCase()) &&
      (!filters.organizer || event.organizer?.trim().toLowerCase() === filters.organizer.toLowerCase()) &&
      (!filters.fromDate || date >= filters.fromDate) && (!filters.toDate || date <= filters.toDate);
  }).sort(sorters[filters.sort]);
}

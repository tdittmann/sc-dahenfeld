import type { CalendarItem } from '@/models/calendar';
import { request } from './http';
import { bool, many, num, obj, str, strOrNull, type JsonApiDocument } from './jsonapi';
import { toMatch } from './matches';

function toItem(a: Record<string, unknown>): CalendarItem | null {
  const base = { key: str(a.id), date: str(a.date), hasTime: bool(a.hasTime) };
  if (!base.date) return null;
  if (a.kind === 'match') return { ...base, kind: 'match', match: toMatch(obj(a.match)) };
  if (a.kind === 'event') {
    const e = obj(a.event);
    return {
      ...base,
      kind: 'event',
      event: {
        id: num(e.id),
        title: str(e.title),
        endDate: strOrNull(e.endDate),
        place: str(e.place),
        image: strOrNull(e.image),
      },
    };
  }
  return null; // unknown kinds from a newer server
}

/** Matches of the app teams + public events of one month ("2026-12"), sorted by start. */
export async function fetchCalendar(month: string, signal?: AbortSignal): Promise<CalendarItem[]> {
  const { data } = await request<JsonApiDocument>('scdapp/calendar', { query: { month }, signal });
  return many(data)
    .map(toItem)
    .filter((i): i is CalendarItem => i !== null);
}

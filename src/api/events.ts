import type { EventDetail, EventList, EventSummary } from '@/models/event';
import { request } from './http';
import { bool, many, num, obj, one, str, strOrNull, type JsonApiDocument } from './jsonapi';

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^\d{2}:\d{2}$/;

function toEvent(e: Record<string, unknown>): EventSummary {
  const endDate = strOrNull(e.endDate);
  const time = strOrNull(e.time);
  return {
    id: num(e.id),
    title: str(e.title),
    date: str(e.date).slice(0, 10),
    endDate: endDate && DAY.test(endDate) ? endDate : null,
    time: time && TIME.test(time) ? time : null,
    today: bool(e.today),
    place: str(e.place),
    image: strOrNull(e.image),
    imageAlt: str(e.imageAlt),
    teaser: str(e.teaser),
  };
}

/** Upcoming events (soonest first) or past events of the current year (newest first). */
export async function fetchEvents(when: 'upcoming' | 'past', signal?: AbortSignal): Promise<EventList> {
  const { data } = await request<JsonApiDocument>('scdevents/events', {
    query: when === 'past' ? { filter: { when: 'past' } } : undefined,
    signal,
  });
  return {
    items: many(data)
      .map(toEvent)
      .filter((e) => DAY.test(e.date)),
    year: num(obj(data.meta).year) || new Date().getFullYear(),
  };
}

export async function fetchEvent(id: number, signal?: AbortSignal): Promise<EventDetail> {
  const { data } = await request<JsonApiDocument>(`scdevents/events/${id}`, { signal });
  const e = one(data);
  return { ...toEvent(e), html: str(e.html), url: str(e.url) };
}

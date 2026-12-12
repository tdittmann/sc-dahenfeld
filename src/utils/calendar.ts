import type { CalendarItem } from '@/models/calendar';
import { clubDay } from './dates';

/** "2026-12" of a club day "2026-12-13". */
export const monthOf = (day: string): string => day.slice(0, 7);

/** Adds months to "2026-12" → "2027-01". */
export function addMonths(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

/** "Dezember 2026" */
export function monthLabel(month: string): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  return new Intl.DateTimeFormat('de-DE', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(Date.UTC(y, m - 1, 1)),
  );
}

export interface GridDay {
  /** YYYY-MM-DD */
  day: string;
  /** Day of month (1–31). */
  num: number;
  inMonth: boolean;
}

const iso = (d: Date) => d.toISOString().slice(0, 10);

/** Month grid in weeks starting on Monday (German calendar), with the outside days of the first/last week. */
export function monthGrid(month: string): GridDay[] {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const first = new Date(Date.UTC(y, m - 1, 1));
  const start = new Date(first);
  start.setUTCDate(1 - ((first.getUTCDay() + 6) % 7));
  const last = new Date(Date.UTC(y, m, 0));
  const end = new Date(last);
  end.setUTCDate(last.getUTCDate() + (6 - ((last.getUTCDay() + 6) % 7)));

  const days: GridDay[] = [];
  for (const d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
    days.push({ day: iso(d), num: d.getUTCDate(), inMonth: d.getUTCMonth() === m - 1 });
  }
  return days;
}

/** Days from `from` to `to` (YYYY-MM-DD, inclusive). */
function daysBetween(from: string, to: string): string[] {
  const out: string[] = [];
  const d = new Date(`${from}T00:00:00Z`);
  const end = new Date(`${to}T00:00:00Z`);
  for (let i = 0; d <= end && i < 62; i++, d.setUTCDate(d.getUTCDate() + 1)) out.push(iso(d));
  return out;
}

/**
 * Items per club day. A multi-day event is listed on every day it covers; the server sends it
 * once, at its start.
 */
export function itemsByDay(items: CalendarItem[]): Map<string, CalendarItem[]> {
  const map = new Map<string, CalendarItem[]>();
  for (const item of items) {
    const start = clubDay(item.date);
    if (!start) continue;
    const end = item.kind === 'event' && item.event.endDate && item.event.endDate > start ? item.event.endDate : start;
    for (const day of daysBetween(start, end)) {
      const list = map.get(day) ?? [];
      list.push(item);
      map.set(day, list);
    }
  }
  return map;
}

/** Day to select when a month opens: the wanted day, else today, else the first day with entries, else the 1st. */
export function initialDay(
  month: string,
  byDay: Map<string, CalendarItem[]>,
  wanted: string | null,
  today: string,
): string {
  if (wanted && monthOf(wanted) === month) return wanted;
  if (monthOf(today) === month) return today;
  const first = [...byDay.keys()].filter((d) => monthOf(d) === month).sort()[0];
  return first ?? `${month}-01`;
}

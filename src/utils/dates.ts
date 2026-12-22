/**
 * Date formatting for the app: always German, always club time (Europe/Berlin), whatever the
 * phone's time zone is. No moment.js.
 */

const TZ = 'Europe/Berlin';

const fmt = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('de-DE', { timeZone: TZ, ...options });

const weekdayShort = fmt({ weekday: 'short' });
const dayMonth = fmt({ day: '2-digit', month: '2-digit' });
const date = fmt({ day: '2-digit', month: '2-digit', year: 'numeric' });
const time = fmt({ hour: '2-digit', minute: '2-digit', hour12: false });
const monthShort = fmt({ month: 'short' });
const dayOnly = fmt({ day: 'numeric' });
const day2 = fmt({ day: '2-digit' });
const weekdayLong = fmt({ weekday: 'long' });
const ymd = fmt({ year: 'numeric', month: '2-digit', day: '2-digit' });

function toDate(value: string | Date): Date | null {
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** "Sa" (some ICU versions give "Sa."; the mockups use the form without the dot). */
export function weekday(value: string | Date): string {
  const d = toDate(value);
  return d ? weekdayShort.format(d).replace('.', '') : '';
}

/** "12.12." */
export function formatDayMonth(value: string | Date): string {
  const d = toDate(value);
  // de-DE already ends with a dot: "12.12."
  return d ? dayMonth.format(d) : '';
}

/** "12.12.2026" */
export function formatDate(value: string | Date): string {
  const d = toDate(value);
  return d ? date.format(d) : '';
}

/** "14:30" */
export function formatTime(value: string | Date): string {
  const d = toDate(value);
  return d ? time.format(d) : '';
}

/** "Sa, 12.12.2026, 10:12 Uhr" */
export function formatDateTime(value: string | Date): string {
  const d = toDate(value);
  return d ? `${weekday(d)}, ${formatDate(d)}, ${formatTime(d)} Uhr` : '';
}

/** Date block of a list row: { day: "12", month: "Dez" }. */
export function dateBlock(value: string | Date): { day: string; month: string } {
  const d = toDate(value);
  return d ? { day: dayOnly.format(d), month: monthShort.format(d).replace('.', '') } : { day: '', month: '' };
}

/** Calendar day in club time: "2026-12-13". */
export function clubDay(value: string | Date): string {
  const d = toDate(value);
  if (!d) return '';
  const parts = Object.fromEntries(ymd.formatToParts(d).map((p) => [p.type, p.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

/**
 * Heading date of the Spielwochenende block (spec §4.13.8.7):
 * one day → "So, 13.12."; several days → "Sa/So, 12.–13.12." (range of the first and last day).
 */
export function weekendLabel(dates: string[]): string {
  const days = [...new Set(dates.filter(Boolean).map(clubDay))].sort();
  if (!days.length) return '';
  const first = new Date(`${days[0]}T12:00:00Z`);
  const last = new Date(`${days[days.length - 1]}T12:00:00Z`);
  if (days.length === 1) return `${weekday(first)}, ${formatDayMonth(first)}`;
  const sameMonth = days[0]!.slice(0, 7) === days[days.length - 1]!.slice(0, 7);
  const from = sameMonth ? `${day2.format(first)}.` : formatDayMonth(first);
  return `${weekday(first)}/${weekday(last)}, ${from}–${formatDayMonth(last)}`;
}

/** True when the dates fall on more than one club day. */
export function spansSeveralDays(dates: string[]): boolean {
  return new Set(dates.filter(Boolean).map(clubDay)).size > 1;
}

/** News date: "Heute, 10:12 Uhr" / "Gestern, 18:05 Uhr" / "Mi, 09.12.2026". */
export function formatNewsDate(value: string | Date, now: Date = new Date()): string {
  const d = toDate(value);
  if (!d) return '';
  const day = clubDay(d);
  if (day === clubDay(now)) return `Heute, ${formatTime(d)} Uhr`;
  if (day === clubDay(new Date(now.getTime() - 86_400_000))) return `Gestern, ${formatTime(d)} Uhr`;
  return `${weekday(d)}, ${formatDate(d)}`;
}

/** Noon UTC of a club day ("2026-12-13") — safe to format in Europe/Berlin without shifting the day. */
export function dayDate(day: string): Date {
  return new Date(`${day}T12:00:00Z`);
}

/** "Freitag, 12.03.2027" */
export function formatLongDate(value: string | Date): string {
  const d = toDate(value);
  return d ? `${weekdayLong.format(d)}, ${formatDate(d)}` : '';
}

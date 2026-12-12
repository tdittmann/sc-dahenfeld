import type { Match } from './match';

/** Public event of com_scd_events as listed in the calendar. */
export interface CalendarEvent {
  id: number;
  title: string;
  /** Last day (YYYY-MM-DD) of a multi-day event, else null. */
  endDate: string | null;
  place: string;
  image: string | null;
}

interface Base {
  /** "match-12" / "event-7" */
  key: string;
  /** Start (ISO 8601). */
  date: string;
  hasTime: boolean;
}

export type CalendarItem = (Base & { kind: 'match'; match: Match }) | (Base & { kind: 'event'; event: CalendarEvent });

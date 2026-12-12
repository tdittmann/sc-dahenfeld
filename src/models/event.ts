/** `scdevents/events` (spec §4.11, §4.13.8.3). Dates are club wall-clock days ("2026-12-13"). */
export interface EventSummary {
  id: number;
  title: string;
  /** First day, "YYYY-MM-DD". */
  date: string;
  /** Last day of a multi-day event, else null. */
  endDate: string | null;
  /** "19:30" or null when no time is set. */
  time: string | null;
  /** Running today (start ≤ today ≤ end). */
  today: boolean;
  place: string;
  image: string | null;
  imageAlt: string;
  teaser: string;
}

export interface EventDetail extends EventSummary {
  /** Editor HTML, cleaned on the server. */
  html: string;
  /** Website URL of the event. */
  url: string;
}

export interface EventList {
  items: EventSummary[];
  /** Current year (title of the "Vergangen" tab). */
  year: number;
}

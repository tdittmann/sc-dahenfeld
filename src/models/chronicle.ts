/** One chapter of the club chronicle: an article of the chronicle category. */
export interface ChronicleEntry {
  /** Article id, opens `/article/:id`. */
  id: number;
  title: string;
  /** Period as written by the editor ("1946", "1960er"), or null. Never the publish date. */
  year: string | null;
  teaser: string;
}

/** `scdapp/chronicle` (spec §4.13.8.3): title and subtitle come from the component options. */
export interface Chronicle {
  title: string;
  subtitle: string;
  entries: ChronicleEntry[];
}

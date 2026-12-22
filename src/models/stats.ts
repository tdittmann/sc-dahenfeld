/** Admin statistics (`scdstats/*`, spec §4.12, §4.13.8.3). Memory only, never cached (M-7). */

export interface Birthday {
  id: number;
  name: string;
  /** "YYYY-MM-DD" */
  birthday: string;
  /** Current age (already the new age on the birthday itself). */
  age: number;
  /** Days until the next birthday, 0 = today. */
  days: number;
  /** Next birthday "YYYY-MM-DD" (28.02. for 29.02. in non-leap years). */
  next: string;
  leapDay: boolean;
}

export interface Birthdays {
  items: Birthday[];
  summary: { today: number; week: number; month: number; total: number };
}

export interface PlayerStat {
  id: number;
  name: string;
  sp: number;
  s11: number;
  ein: number;
  aus: number;
  min: number;
  s: number;
  u: number;
  n: number;
  tore: number;
  gk: number;
  grk: number;
  rk: number;
  kt: number;
  kap: number;
}

export interface Players {
  items: PlayerStat[];
  summary: { players: number; matches: number; goals: number; seasons: number };
  configured: boolean;
}

export type TeamKey = '1' | '2' | 'beide';

export interface Record_ {
  sp: number;
  s: number;
  u: number;
  n: number;
  gf: number;
  ga: number;
  pps: number;
}

export interface StatMatch {
  date: string;
  season: string;
  home: boolean;
  gf: number;
  ga: number;
  opponent: string;
}

export interface Streak {
  best: number;
  from: string | null;
  to: string | null;
  current: number;
}

export interface SeasonStat extends Record_ {
  season: string;
  league: string;
  place: number | null;
  teams: number;
  pts: number;
  running: boolean;
}

export interface OpponentStat extends Record_ {
  name: string;
}

export interface TeamStats {
  team: TeamKey;
  configured: boolean;
  single: boolean;
  available: Record<TeamKey, boolean>;
  summary: Record_ & { seasons: number };
  records: { wins: StatMatch[]; losses: StatMatch[]; goals: StatMatch[] };
  streaks: Partial<Record<'wins' | 'unbeaten' | 'winless' | 'losses' | 'clean' | 'scored', Streak>>;
  homeAway: { home: Record_; away: Record_; total: Record_ };
  grid: { grid: number[][]; most: { gf: number; ga: number; n: number } | null };
  seasons: SeasonStat[];
  bestSeason: string | null;
  worstSeason: string | null;
  opponents: OpponentStat[];
  favourite: OpponentStat | null;
  bogey: OpponentStat | null;
}

/* ---- Arena-Auslastung (spec §4.17.6a, GET scdstats/arena) ---------------------------------- */

export type ArenaPeriod = 'week' | 'month' | 'year';
export type SlotState = 'booked' | 'free' | 'blocked' | 'unknown' | 'future';
export type LeadKey = 'same' | 'week' | 'more';

export interface ArenaBar {
  /** Y-m-d (week, month) or Y-m (year) */
  date: string;
  label: string;
  title: string;
  booked: number;
  blocked: number;
  /** opening hours of the day/month (bookable + blocked + no data) */
  total: number;
  incomplete: boolean;
  /** no data for this day/month (before recording or in the future) */
  gap: boolean;
}

export interface ArenaDay {
  date: string;
  weekday: number;
  gap: boolean;
  states: Record<string, SlotState>;
}

export interface ArenaCell {
  slot: string;
  weekday: number;
  booked: number;
  known: number;
  /** null = no known bookable slot */
  percent: number | null;
  /** shade 0–5 */
  level: number;
}

export interface ArenaStats {
  installed: boolean;
  recordingSince: string | null;
  hasData: boolean;
  period: {
    type: ArenaPeriod;
    start: string;
    end: string;
    running: boolean;
    label: string;
    sub: string | null;
    prev: { date: string; label: string } | null;
    next: { date: string; label: string } | null;
  };
  slots: string[];
  dayHours: number;
  kpis: {
    booked: number;
    bookable: number;
    blocked: number;
    utilisation: number;
    days: number;
    incompleteDays: number;
  };
  comparison: {
    label: string;
    partial: boolean;
    deltaHours: number;
    deltaPoints: number;
  } | null;
  bars: ArenaBar[];
  leads: Record<LeadKey, { hours: number; percent: number }> & { none: number };
  grid: { type: 'states'; days: ArenaDay[] } | { type: 'heat'; cells: ArenaCell[] };
}

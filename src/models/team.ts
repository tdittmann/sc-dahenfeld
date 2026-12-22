import type { ArticleSummary } from './article';
import type { Match, Outcome, PersonRef } from './match';

/** A season of a team = one sportsmanagement project. */
export interface Season {
  projectId: number;
  /** "2026/27" */
  season: string;
  competition: string;
}

export interface SeasonResult extends Season {
  rank: number | null;
  teams: number;
}

/** `scdapp/teams` (current season resolved on the server). */
export interface TeamSummary {
  id: number;
  label: string;
  badge: string;
  name: string;
  logo: string | null;
  season: Season;
  rank: number | null;
  teams: number;
  played: number;
  points: number;
  goalDiff: number;
  /** Last five results, oldest first. */
  form: Outcome[];
  next: Match | null;
  last: Match | null;
}

/** Overview tab: maintained once in the website's team module (mod_scd_team). */
export interface TeamInfo {
  trainers: { name: string; role: string; image: string | null }[];
  email: string;
  times: { day: string; time: string; place: string }[];
  timesNote: string;
  news: ArticleSummary[];
}

export interface TeamDetail extends TeamSummary {
  /** All seasons, newest first. */
  seasons: SeasonResult[];
  info: TeamInfo;
}

/** Statistik tab (`scdapp/teams/{id}/stats`), same rules as the website team page. */
export interface TeamStats {
  season: Season;
  totals: {
    rank: number;
    played: number;
    won: number;
    draw: number;
    lost: number;
    goalsFor: number;
    goalsAgainst: number;
    points: number;
  } | null;
  scorers: { person: PersonRef; goals: number }[];
  minutes: { person: PersonRef; minutes: number }[];
  cards: { person: PersonRef; yellow: number; yellowRed: number; red: number; total: number }[];
}

export interface RankingRow {
  rank: number;
  teamId: number;
  name: string;
  logo: string | null;
  played: number;
  won: number;
  draw: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDiff: number;
  points: number;
  own: boolean;
}

export interface Ranking {
  season: Season;
  /** Played matches of the league. */
  matches: number;
  rows: RankingRow[];
}

export interface SquadPlayer {
  id: number;
  name: string;
  firstname: string;
  lastname: string;
  image: string | null;
  position: string;
  jerseyNumber: number | null;
  /** Only in admin responses. */
  hidden: boolean;
}

export interface Squad {
  season: Season;
  players: SquadPlayer[];
}

export interface TeamMatches {
  season: Season;
  matches: Match[];
}

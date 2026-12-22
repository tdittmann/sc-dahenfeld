export interface PlayerStats {
  matches: number;
  starts: number;
  substitutedIn: number;
  substitutedOut: number;
  minutes: number;
  goals: number;
  yellowCards: number;
  yellowRedCards: number;
  redCards: number;
}

export interface TeamRef {
  id: number;
  label: string;
  badge: string;
}

/** One appearance (website player page: match list per season). */
export interface PersonGame {
  id: number;
  date: string | null;
  home: string;
  away: string;
  isHome: boolean;
  result: { home: number; away: number } | null;
  outcome: 'S' | 'U' | 'N' | null;
  minutes: number;
  started: boolean;
  goals: number;
  yellowCards: number;
  yellowRedCards: number;
  redCards: number;
}

/** Statistics in one league season of an app team. */
export interface PersonSeason extends PlayerStats {
  projectId: number;
  season: string;
  competition: string;
  team: TeamRef | null;
  /** Newest first. */
  games: PersonGame[];
  /** Matches with a result of the player's team (only for `current`, else null). */
  teamMatches: number | null;
}

/** `scdapp/persons/{id}`: no birth date in public responses (admin only, later). */
export interface Person {
  id: number;
  name: string;
  firstname: string;
  lastname: string;
  image: string | null;
  position: string;
  jerseyNumber: number | null;
  team: TeamRef | null;
  hidden: boolean;
  /** "YYYY-MM-DD", only in admin responses. */
  birthday: string | null;
  /** Newest season (or the requested one), null without matches. */
  current: PersonSeason | null;
  /** Newest first. */
  seasons: PersonSeason[];
  career: PlayerStats & { seasons: number };
}

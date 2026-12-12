/** scheduled → live (kick-off until +2 h) → pending (result missing) → finished; or cancelled. */
export type MatchStatus = 'scheduled' | 'live' | 'pending' | 'finished' | 'cancelled';

/** S = Sieg, U = Unentschieden, N = Niederlage (from the app team's view). */
export type Outcome = 'S' | 'U' | 'N';

export interface MatchSide {
  teamId: number;
  name: string;
  logo: string | null;
  /** True when this side is one of the app teams. */
  own: boolean;
}

/** Match of an app team (`scdapp/matches`). */
export interface Match {
  id: number;
  /** Kick-off as ISO 8601 with offset (local club time) or null. */
  date: string | null;
  hasTime: boolean;
  round: string;
  matchday: number | null;
  projectId: number;
  season: string;
  competition: string;
  home: MatchSide;
  away: MatchSide;
  result: { home: number; away: number } | null;
  outcome: Outcome | null;
  status: MatchStatus;
  /** The app team playing ("1." / "2." badge). */
  team: { id: number; label: string; badge: string } | null;
  venue: { name: string; address: string; zip: string; city: string } | null;
  reportArticleId: number | null;
}

/** Spielwochenende (M-13): all matches of the app teams on the current/next weekend with matches. */
export interface MatchWeekend {
  /** Friday (YYYY-MM-DD) or null when no upcoming weekend has matches. */
  from: string | null;
  /** Sunday (YYYY-MM-DD) or null. */
  to: string | null;
  matches: Match[];
}

export type MatchEventType = 'goal' | 'yellow' | 'yellowred' | 'red' | 'substitution';

/** Linked person (null on the server for hidden persons unless an admin asks). */
export interface PersonRef {
  id: number;
  name: string;
}

export interface MatchEvent {
  minute: number | null;
  type: MatchEventType;
  side: 'home' | 'away' | null;
  player: PersonRef | null;
  /** Substitutions: the player who went off. */
  replaced: PersonRef | null;
}

export interface LineupPlayer extends PersonRef {
  position: string;
  jerseyNumber: number | null;
  captain: boolean;
}

/** One league match of the app team against the opponent's club (from the app team's view). */
export interface Duel {
  id: number;
  date: string | null;
  season: string;
  home: boolean;
  goalsFor: number;
  goalsAgainst: number;
  outcome: Outcome;
}

/** Direkter Vergleich: all league matches against the opponent's club, newest first. */
export interface HeadToHead {
  count: number;
  won: number;
  draw: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  pointsPerGame: number;
  best: Duel | null;
  worst: Duel | null;
  duels: Duel[];
}

/** Form & Tabelle of one side before kick-off. */
export interface SideForm {
  rank: number;
  points: number;
  played: number;
  form: Outcome[];
}

/** Match detail (`scdapp/matches/{id}`): events and lineup when maintained in sportsmanagement. */
export interface MatchDetail extends Match {
  events: MatchEvent[];
  lineup: { home: LineupPlayer[]; away: LineupPlayer[] };
  h2h: HeadToHead | null;
  /** Only before kick-off, null until the first match of the season was played. */
  form: { home: SideForm | null; away: SideForm | null } | null;
}

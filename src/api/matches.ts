import type {
  Duel,
  HeadToHead,
  LineupPlayer,
  Match,
  MatchDetail,
  MatchEvent,
  MatchEventType,
  MatchSide,
  MatchStatus,
  MatchWeekend,
  Outcome,
  PersonRef,
  SideForm,
} from '@/models/match';
import { request } from './http';
import { arr, bool, many, num, numOrNull, obj, one, str, strOrNull, type JsonApiDocument } from './jsonapi';

const STATUSES: MatchStatus[] = ['scheduled', 'live', 'pending', 'finished', 'cancelled'];
const OUTCOMES: Outcome[] = ['S', 'U', 'N'];

function side(v: unknown): MatchSide {
  const s = obj(v);
  return { teamId: num(s.teamId), name: str(s.name), logo: strOrNull(s.logo), own: bool(s.own) };
}

export function toMatch(m: Record<string, unknown>): Match {
  const result = m.result ? obj(m.result) : null;
  const team = m.team ? obj(m.team) : null;
  const venue = m.venue ? obj(m.venue) : null;
  const status = str(m.status) as MatchStatus;
  const outcome = str(m.outcome) as Outcome;
  return {
    id: num(m.id),
    date: strOrNull(m.date),
    hasTime: bool(m.hasTime),
    round: str(m.round),
    matchday: numOrNull(m.matchday),
    projectId: num(m.projectId),
    season: str(m.season),
    competition: str(m.competition),
    home: side(m.home),
    away: side(m.away),
    result: result ? { home: num(result.home), away: num(result.away) } : null,
    outcome: OUTCOMES.includes(outcome) ? outcome : null,
    status: STATUSES.includes(status) ? status : 'scheduled',
    team: team ? { id: num(team.id), label: str(team.label), badge: str(team.badge) } : null,
    venue: venue
      ? { name: str(venue.name), address: str(venue.address), zip: str(venue.zip), city: str(venue.city) }
      : null,
    reportArticleId: numOrNull(m.reportArticleId),
  };
}

/** Spielwochenende for the start screen (M-13). */
export async function fetchWeekend(signal?: AbortSignal): Promise<MatchWeekend> {
  const { data } = await request<JsonApiDocument>('scdapp/matches', { query: { weekend: 'current' }, signal });
  const weekend = obj(obj(data.meta).weekend);
  const matches = many(data)
    .map(toMatch)
    .sort((a, b) => (a.date ? Date.parse(a.date) : Infinity) - (b.date ? Date.parse(b.date) : Infinity));
  return { from: strOrNull(weekend.from), to: strOrNull(weekend.to), matches };
}

const EVENT_TYPES: MatchEventType[] = ['goal', 'yellow', 'yellowred', 'red', 'substitution'];

function person(v: unknown): PersonRef | null {
  if (!v) return null;
  const p = obj(v);
  return num(p.id) > 0 ? { id: num(p.id), name: str(p.name) } : null;
}

function toEvent(v: unknown): MatchEvent | null {
  const e = obj(v);
  const type = str(e.type) as MatchEventType;
  if (!EVENT_TYPES.includes(type)) return null;
  const side = e.side === 'home' || e.side === 'away' ? e.side : null;
  return { minute: numOrNull(e.minute), type, side, player: person(e.player), replaced: person(e.replaced) };
}

function toPlayer(v: unknown): LineupPlayer | null {
  const p = person(v);
  if (!p) return null;
  const raw = obj(v);
  return { ...p, position: str(raw.position), jerseyNumber: numOrNull(raw.jerseyNumber), captain: bool(raw.captain) };
}

function outcomes(v: unknown): Outcome[] {
  return arr(v).filter((o): o is Outcome => OUTCOMES.includes(o as Outcome));
}

function toDuel(v: unknown): Duel | null {
  const d = obj(v);
  const outcome = str(d.outcome) as Outcome;
  if (!OUTCOMES.includes(outcome)) return null;
  return {
    id: num(d.id),
    date: strOrNull(d.date),
    season: str(d.season),
    home: bool(d.home),
    goalsFor: num(d.goalsFor),
    goalsAgainst: num(d.goalsAgainst),
    outcome,
  };
}

function toH2h(v: unknown): HeadToHead | null {
  if (!v) return null;
  const h = obj(v);
  return {
    count: num(h.count),
    won: num(h.won),
    draw: num(h.draw),
    lost: num(h.lost),
    goalsFor: num(h.goalsFor),
    goalsAgainst: num(h.goalsAgainst),
    pointsPerGame: num(h.pointsPerGame),
    best: h.best ? toDuel(h.best) : null,
    worst: h.worst ? toDuel(h.worst) : null,
    duels: arr(h.duels)
      .map(toDuel)
      .filter((d): d is Duel => d !== null),
  };
}

function toSideForm(v: unknown): SideForm | null {
  if (!v) return null;
  const f = obj(v);
  return { rank: num(f.rank), points: num(f.points), played: num(f.played), form: outcomes(f.form) };
}

export function toMatchDetail(m: Record<string, unknown>): MatchDetail {
  const lineup = obj(m.lineup);
  const players = (v: unknown) =>
    arr(v)
      .map(toPlayer)
      .filter((p): p is LineupPlayer => p !== null);
  return {
    ...toMatch(m),
    events: arr(m.events)
      .map(toEvent)
      .filter((e): e is MatchEvent => e !== null),
    lineup: { home: players(lineup.home), away: players(lineup.away) },
    h2h: toH2h(m.h2h),
    form: m.form ? { home: toSideForm(obj(m.form).home), away: toSideForm(obj(m.form).away) } : null,
  };
}

/** One match with events and lineup (`scdapp/matches/{id}`). */
/** `headers`: admin token → hidden players included (never cached). */
export async function fetchMatch(
  id: number,
  signal?: AbortSignal,
  headers?: Record<string, string>,
): Promise<MatchDetail> {
  const { data } = await request<JsonApiDocument>(`scdapp/matches/${id}`, { signal, headers });
  return toMatchDetail(one(data));
}

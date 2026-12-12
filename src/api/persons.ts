import type { Person, PersonGame, PersonSeason, PlayerStats, TeamRef } from '@/models/person';
import { request } from './http';
import { arr, bool, num, numOrNull, obj, one, str, strOrNull, type JsonApiDocument } from './jsonapi';

function stats(v: unknown): PlayerStats {
  const s = obj(v);
  return {
    matches: num(s.matches),
    starts: num(s.starts),
    substitutedIn: num(s.substitutedIn),
    substitutedOut: num(s.substitutedOut),
    minutes: num(s.minutes),
    goals: num(s.goals),
    yellowCards: num(s.yellowCards),
    yellowRedCards: num(s.yellowRedCards),
    redCards: num(s.redCards),
  };
}

function team(v: unknown): TeamRef | null {
  if (!v) return null;
  const t = obj(v);
  return num(t.id) > 0 ? { id: num(t.id), label: str(t.label), badge: str(t.badge) } : null;
}

function game(v: unknown): PersonGame {
  const g = obj(v);
  const result = g.result ? obj(g.result) : null;
  const outcome = str(g.outcome);
  return {
    id: num(g.id),
    date: strOrNull(g.date),
    home: str(g.home),
    away: str(g.away),
    isHome: bool(g.isHome),
    result: result ? { home: num(result.home), away: num(result.away) } : null,
    outcome: outcome === 'S' || outcome === 'U' || outcome === 'N' ? outcome : null,
    minutes: num(g.minutes),
    started: bool(g.started),
    goals: num(g.goals),
    yellowCards: num(g.yellowCards),
    yellowRedCards: num(g.yellowRedCards),
    redCards: num(g.redCards),
  };
}

function season(v: unknown): PersonSeason {
  const s = obj(v);
  return {
    ...stats(s),
    projectId: num(s.projectId),
    season: str(s.season),
    competition: str(s.competition),
    team: team(s.team),
    games: arr(s.games).map(game),
    teamMatches: numOrNull(s.teamMatches),
  };
}

/**
 * `projectId` (season): `current` = that season instead of the newest one.
 * `headers`: admin token → hidden persons and the birth date (never cached).
 */
export async function fetchPerson(
  id: number,
  projectId: number,
  signal?: AbortSignal,
  headers?: Record<string, string>,
): Promise<Person> {
  const query = projectId ? { filter: { season: projectId } } : undefined;
  const { data } = await request<JsonApiDocument>(`scdapp/persons/${id}`, { signal, headers, query });
  const p = one(data);
  return {
    id: num(p.id),
    name: str(p.name),
    firstname: str(p.firstname),
    lastname: str(p.lastname),
    image: strOrNull(p.image),
    position: str(p.position),
    jerseyNumber: numOrNull(p.jerseyNumber),
    team: team(p.team),
    hidden: bool(p.hidden),
    birthday: strOrNull(p.birthday),
    current: p.current ? season(p.current) : null,
    seasons: arr(p.seasons).map(season),
    career: { ...stats(p.career), seasons: num(obj(p.career).seasons) },
  };
}

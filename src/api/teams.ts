import type { Outcome, PersonRef } from '@/models/match';
import type {
  Ranking,
  RankingRow,
  Season,
  SeasonResult,
  Squad,
  SquadPlayer,
  TeamDetail,
  TeamInfo,
  TeamMatches,
  TeamStats,
  TeamSummary,
} from '@/models/team';
import { toSummary } from './articles';
import { request } from './http';
import { arr, bool, many, num, numOrNull, obj, one, str, strOrNull, type JsonApiDocument } from './jsonapi';
import { toMatch } from './matches';

const OUTCOMES: Outcome[] = ['S', 'U', 'N'];

export function toSeason(v: unknown): Season {
  const s = obj(v);
  return { projectId: num(s.projectId), season: str(s.season), competition: str(s.competition) };
}

export function toTeamSummary(t: Record<string, unknown>): TeamSummary {
  return {
    id: num(t.id),
    label: str(t.label),
    badge: str(t.badge),
    name: str(t.name),
    logo: strOrNull(t.logo),
    season: toSeason(t.season),
    rank: numOrNull(t.rank),
    teams: num(t.teams),
    played: num(t.played),
    points: num(t.points),
    goalDiff: num(t.goalDiff),
    form: arr(t.form).filter((o): o is Outcome => OUTCOMES.includes(o as Outcome)),
    next: t.next ? toMatch(obj(t.next)) : null,
    last: t.last ? toMatch(obj(t.last)) : null,
  };
}

const seasonFilter = (season?: number) => (season ? { season } : undefined);

/** App teams with league, rank and form (`scdapp/teams`). */
export async function fetchTeams(signal?: AbortSignal): Promise<TeamSummary[]> {
  const { data } = await request<JsonApiDocument>('scdapp/teams', { signal });
  return many(data).map(toTeamSummary);
}

function toInfo(v: unknown): TeamInfo {
  const i = obj(v);
  return {
    trainers: arr(i.trainers)
      .map(obj)
      .map((t) => ({ name: str(t.name), role: str(t.role), image: strOrNull(t.image) }))
      .filter((t) => t.name),
    email: str(i.email),
    times: arr(i.times)
      .map(obj)
      .map((t) => ({ day: str(t.day), time: str(t.time), place: str(t.place) }))
      .filter((t) => t.day),
    timesNote: str(i.timesNote),
    news: arr(i.news).map((a) => toSummary(obj(a))),
  };
}

/** One team + all its seasons + overview info (`scdapp/teams/{id}`). */
export async function fetchTeam(id: number, signal?: AbortSignal): Promise<TeamDetail> {
  const { data } = await request<JsonApiDocument>(`scdapp/teams/${id}`, { signal });
  const t = one(data);
  return {
    ...toTeamSummary(t),
    seasons: arr(t.seasons).map((s): SeasonResult => ({
      ...toSeason(s),
      rank: numOrNull(obj(s).rank),
      teams: num(obj(s).teams),
    })),
    info: toInfo(t.info),
  };
}

function personRef(v: unknown): PersonRef {
  const p = obj(v);
  return { id: num(p.id), name: str(p.name) };
}

/** Statistik tab: totals, scorers, minutes, cards (current season unless `season` = projectId). */
export async function fetchTeamStats(teamId: number, season?: number, signal?: AbortSignal): Promise<TeamStats> {
  const { data } = await request<JsonApiDocument>(`scdapp/teams/${teamId}/stats`, {
    query: { filter: seasonFilter(season) },
    signal,
  });
  const r = one(data);
  const t = r.totals ? obj(r.totals) : null;
  return {
    season: toSeason(r.season),
    totals: t
      ? {
          rank: num(t.rank),
          played: num(t.played),
          won: num(t.won),
          draw: num(t.draw),
          lost: num(t.lost),
          goalsFor: num(t.goalsFor),
          goalsAgainst: num(t.goalsAgainst),
          points: num(t.points),
        }
      : null,
    scorers: arr(r.scorers)
      .map(obj)
      .map((x) => ({ person: personRef(x.person), goals: num(x.goals) })),
    minutes: arr(r.minutes)
      .map(obj)
      .map((x) => ({ person: personRef(x.person), minutes: num(x.minutes) })),
    cards: arr(r.cards)
      .map(obj)
      .map((x) => ({
        person: personRef(x.person),
        yellow: num(x.yellow),
        yellowRed: num(x.yellowRed),
        red: num(x.red),
        total: num(x.total),
      })),
  };
}

function toRow(v: unknown): RankingRow {
  const r = obj(v);
  return {
    rank: num(r.rank),
    teamId: num(r.teamId),
    name: str(r.name),
    logo: strOrNull(r.logo),
    played: num(r.played),
    won: num(r.won),
    draw: num(r.draw),
    lost: num(r.lost),
    goalsFor: num(r.goalsFor),
    goalsAgainst: num(r.goalsAgainst),
    goalDiff: num(r.goalDiff),
    points: num(r.points),
    own: bool(r.own),
  };
}

/** League table (current season unless `season` = projectId). */
export async function fetchRanking(teamId: number, season?: number, signal?: AbortSignal): Promise<Ranking> {
  const { data } = await request<JsonApiDocument>(`scdapp/teams/${teamId}/ranking`, {
    query: { filter: seasonFilter(season) },
    signal,
  });
  const r = one(data);
  return { season: toSeason(r.season), matches: num(r.matches), rows: arr(r.rows).map(toRow) };
}

/** All matches of the team in one season, oldest first. */
export async function fetchTeamMatches(teamId: number, season?: number, signal?: AbortSignal): Promise<TeamMatches> {
  const { data } = await request<JsonApiDocument>('scdapp/matches', {
    query: { filter: { team: teamId, ...seasonFilter(season) } },
    signal,
  });
  return { season: toSeason(obj(data.meta).season), matches: many(data).map(toMatch) };
}

function toPlayer(p: Record<string, unknown>): SquadPlayer {
  return {
    id: num(p.id),
    name: str(p.name),
    firstname: str(p.firstname),
    lastname: str(p.lastname),
    image: strOrNull(p.image),
    position: str(p.position),
    jerseyNumber: numOrNull(p.jerseyNumber),
    hidden: bool(p.hidden),
  };
}

/** Squad of one season, ordered by position (`scdapp/persons?filter[team]`). */
export async function fetchSquad(
  teamId: number,
  season?: number,
  signal?: AbortSignal,
  headers?: Record<string, string>,
): Promise<Squad> {
  const { data } = await request<JsonApiDocument>('scdapp/persons', {
    query: { filter: { team: teamId, ...seasonFilter(season) } },
    signal,
    headers,
  });
  return { season: toSeason(obj(data.meta).season), players: many(data).map(toPlayer) };
}

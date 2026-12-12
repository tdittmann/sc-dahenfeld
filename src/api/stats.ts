import type {
  ArenaPeriod,
  ArenaStats,
  Birthdays,
  SlotState,
  OpponentStat,
  PlayerStat,
  Players,
  Record_,
  SeasonStat,
  StatMatch,
  Streak,
  TeamKey,
  TeamStats,
} from '@/models/stats';
import { request } from './http';
import { arr, bool, num, numOrNull, obj, str, strOrNull } from './jsonapi';

/** The stats endpoints answer `{data, meta}` with plain arrays (not JSON:API resources). */
interface StatsDocument {
  data: unknown;
  meta?: unknown;
}

const get = (path: string, headers: Record<string, string>, signal?: AbortSignal) =>
  request<StatsDocument>(path, { headers, signal }).then((r) => r.data);

export async function fetchBirthdays(headers: Record<string, string>, signal?: AbortSignal): Promise<Birthdays> {
  const doc = await get('scdstats/birthdays', headers, signal);
  const s = obj(obj(doc.meta).summary);
  return {
    items: arr(doc.data).map((v) => {
      const b = obj(v);
      return {
        id: num(b.id),
        name: str(b.name),
        birthday: str(b.birthday),
        age: num(b.age),
        days: num(b.days),
        next: str(b.next),
        leapDay: bool(b.leapDay),
      };
    }),
    summary: { today: num(s.today), week: num(s.week), month: num(s.month), total: num(s.total) },
  };
}

const PLAYER_KEYS = ['sp', 's11', 'ein', 'aus', 'min', 's', 'u', 'n', 'tore', 'gk', 'grk', 'rk', 'kt', 'kap'] as const;

export async function fetchPlayers(headers: Record<string, string>, signal?: AbortSignal): Promise<Players> {
  const doc = await get('scdstats/players', headers, signal);
  const meta = obj(doc.meta);
  const s = obj(meta.summary);
  return {
    items: arr(doc.data).map((v) => {
      const p = obj(v);
      const out = { id: num(p.id), name: str(p.name) } as PlayerStat;
      for (const k of PLAYER_KEYS) out[k] = num(p[k]);
      return out;
    }),
    summary: { players: num(s.players), matches: num(s.matches), goals: num(s.goals), seasons: num(s.seasons) },
    configured: meta.configured === undefined ? true : bool(meta.configured),
  };
}

function rec(v: unknown): Record_ {
  const r = obj(v);
  return { sp: num(r.sp), s: num(r.s), u: num(r.u), n: num(r.n), gf: num(r.gf), ga: num(r.ga), pps: num(r.pps) };
}

function match(v: unknown): StatMatch {
  const m = obj(v);
  return {
    date: str(m.date),
    season: str(m.season),
    home: bool(m.home),
    gf: num(m.gf),
    ga: num(m.ga),
    opponent: str(m.opponent),
  };
}

function streak(v: unknown): Streak {
  const s = obj(v);
  return { best: num(s.best), from: strOrNull(s.from), to: strOrNull(s.to), current: num(s.current) };
}

function season(v: unknown): SeasonStat {
  const s = obj(v);
  return {
    ...rec(s),
    season: str(s.season),
    league: str(s.league),
    place: numOrNull(s.place) || null,
    teams: num(s.teams),
    pts: num(s.pts),
    running: bool(s.running),
  };
}

const opponent = (v: unknown): OpponentStat => ({ ...rec(v), name: str(obj(v).name) });

export async function fetchTeamStats(
  team: TeamKey,
  headers: Record<string, string>,
  signal?: AbortSignal,
): Promise<TeamStats> {
  const d = obj((await get(`scdstats/teams/${team}`, headers, signal)).data);
  const records = obj(d.records);
  const streaks = obj(d.streaks);
  const ha = obj(d.homeAway);
  const grid = obj(d.grid);
  const most = grid.most ? obj(grid.most) : null;
  const sh = obj(d.seasonHighlights);
  const oh = obj(d.opponentHighlights);
  const sw = obj(d.teams);
  return {
    team,
    configured: bool(d.configured),
    single: bool(d.single),
    available: { '1': sw['1'] === undefined ? true : bool(sw['1']), '2': bool(sw['2']), beide: bool(sw.beide) },
    summary: { ...rec(d.summary), seasons: num(obj(d.summary).seasons) },
    records: {
      wins: arr(records.wins).map(match),
      losses: arr(records.losses).map(match),
      goals: arr(records.goals).map(match),
    },
    streaks: Object.fromEntries(
      (['wins', 'unbeaten', 'winless', 'losses', 'clean', 'scored'] as const)
        .filter((k) => streaks[k])
        .map((k) => [k, streak(streaks[k])]),
    ),
    homeAway: { home: rec(ha.home), away: rec(ha.away), total: rec(ha.total) },
    grid: {
      grid: arr(grid.grid).map((row) => arr(row).map((n) => num(n))),
      most: most ? { gf: num(most.gf), ga: num(most.ga), n: num(most.n) } : null,
    },
    seasons: arr(d.seasons).map(season),
    bestSeason: sh.best ? str(obj(sh.best).season) : null,
    worstSeason: sh.worst ? str(obj(sh.worst).season) : null,
    opponents: arr(d.opponents).map(opponent),
    favourite: oh.favourite ? opponent(oh.favourite) : null,
    bogey: oh.bogey ? opponent(oh.bogey) : null,
  };
}

const SLOT_STATES: SlotState[] = ['booked', 'free', 'blocked', 'unknown', 'future'];
const slotState = (v: unknown): SlotState => (SLOT_STATES.includes(v as SlotState) ? (v as SlotState) : 'unknown');

/**
 * Arena-Auslastung (spec §4.17.6a): finished values from the same model as the website page.
 * `date` = any day inside the period (Y-m-d); omitted = today.
 */
export async function fetchArena(
  period: ArenaPeriod,
  date: string | null,
  headers: Record<string, string>,
  signal?: AbortSignal,
): Promise<ArenaStats> {
  const q = new URLSearchParams({ period });
  if (date) q.set('date', date);
  return toArena((await get(`scdstats/arena?${q}`, headers, signal)).data);
}

/** Maps the `data` of scdstats/arena to the domain model (unknown values → safe defaults). */
export function toArena(data: unknown): ArenaStats {
  const d = obj(data);
  const p = obj(d.period);
  const k = obj(d.kpis);
  const c = d.comparison ? obj(d.comparison) : null;
  const l = obj(d.leads);
  const g = obj(d.grid);
  const step = (v: unknown) => (v ? { date: str(obj(v).date), label: str(obj(v).label) } : null);
  const lead = (v: unknown) => ({ hours: num(obj(v).hours), percent: num(obj(v).percent) });
  const type = str(p.type);
  return {
    installed: bool(d.installed),
    recordingSince: strOrNull(d.recordingSince),
    hasData: bool(d.hasData),
    period: {
      type: type === 'month' || type === 'year' ? type : 'week',
      start: str(p.start),
      end: str(p.end),
      running: bool(p.running),
      label: str(p.label),
      sub: strOrNull(p.sub),
      prev: step(p.prev),
      next: step(p.next),
    },
    slots: arr(d.slots).map((s) => str(s)),
    dayHours: num(d.dayHours),
    kpis: {
      booked: num(k.booked),
      bookable: num(k.bookable),
      blocked: num(k.blocked),
      utilisation: num(k.utilisation),
      days: num(k.days),
      incompleteDays: num(k.incompleteDays),
    },
    comparison: c
      ? {
          label: str(c.label),
          partial: bool(c.partial),
          deltaHours: num(c.deltaHours),
          deltaPoints: num(c.deltaPoints),
        }
      : null,
    bars: arr(d.bars).map((v) => {
      const b = obj(v);
      return {
        date: str(b.date),
        label: str(b.label),
        title: str(b.title),
        booked: num(b.booked),
        blocked: num(b.blocked),
        total: num(b.total),
        incomplete: bool(b.incomplete),
        gap: bool(b.gap),
      };
    }),
    leads: { same: lead(l.same), week: lead(l.week), more: lead(l.more), none: num(l.none) },
    grid:
      str(g.type) === 'heat'
        ? {
            type: 'heat',
            cells: arr(g.cells).map((v) => {
              const x = obj(v);
              return {
                slot: str(x.slot),
                weekday: num(x.weekday),
                booked: num(x.booked),
                known: num(x.known),
                percent: x.percent === null || x.percent === undefined ? null : num(x.percent), // 0 % stays 0
                level: num(x.level),
              };
            }),
          }
        : {
            type: 'states',
            days: arr(g.days).map((v) => {
              const x = obj(v);
              const states = obj(x.states);
              return {
                date: str(x.date),
                weekday: num(x.weekday),
                gap: bool(x.gap),
                states: Object.fromEntries(Object.entries(states).map(([slot, st]) => [slot, slotState(st)])),
              };
            }),
          },
  };
}

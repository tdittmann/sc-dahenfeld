import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { fetchTeamStats } from '@/api/stats';
import * as secure from '@/native/secureStorage';
import { useAdminStore } from '@/stores/admin';
import { useAuthStore } from '@/stores/auth';
import { fold } from '@/utils/fold';
import { positions, topList } from '@/utils/stats';
import { API } from '../mocks/fixtures';
import { http, HttpResponse, server } from '../mocks/server';

const keychain = (secure as unknown as { __keychain: Map<string, string> }).__keychain;
const sessionOk = http.get(`${API}scdapp/auth/session`, () =>
  HttpResponse.json({
    data: {
      type: 'auth',
      id: 'session',
      attributes: { user: { name: 'Max' }, expires: '2027-06-10T00:00:00Z', admin: true },
    },
  }),
);
const birthdays = {
  data: [{ id: 1, name: 'Jonas Muster', birthday: '2004-12-12', age: 22, days: 0, next: '2026-12-12', leapDay: false }],
  meta: { summary: { today: 1, week: 3, month: 5, total: 531 } },
};

async function loggedIn() {
  keychain.set('adminToken', 'tok');
  server.use(sessionOk);
  const auth = useAuthStore();
  await auth.init();
  return auth;
}

describe('admin store', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('sends the token, keeps data in memory and drops it on logout', async () => {
    const auth = await loggedIn();
    let header = '';
    server.use(
      http.get(`${API}scdstats/birthdays`, ({ request }) => {
        header = request.headers.get('Authorization') ?? '';
        return HttpResponse.json(birthdays);
      }),
      http.post(`${API}scdapp/auth/logout`, () => new HttpResponse(null, { status: 204 })),
    );
    const admin = useAdminStore();
    await admin.birthdays.load();
    expect(header).toBe('Bearer tok');
    expect(admin.birthdays.data?.summary.total).toBe(531);
    expect(admin.birthdays.data?.items[0]).toMatchObject({ name: 'Jonas Muster', days: 0 });

    await auth.logout();
    expect(admin.birthdays.data).toBeNull();
  });

  it('ends the session on 401', async () => {
    const auth = await loggedIn();
    server.use(
      http.get(`${API}scdstats/players`, () =>
        HttpResponse.json({ errors: [{ status: '401', code: 'unauthorized', title: 'x' }] }, { status: 401 }),
      ),
    );
    const admin = useAdminStore();
    await admin.players.load();
    // The session ends: admin data (and the error) are dropped, App.vue opens the login.
    expect(admin.players.data).toBeNull();
    expect(auth.isAdmin).toBe(false);
    expect(keychain.has('adminToken')).toBe(false);
  });
});

describe('team statistics API', () => {
  it('reads streaks, grid, seasons and highlights', async () => {
    server.use(
      http.get(`${API}scdstats/teams/1`, () =>
        HttpResponse.json({
          data: {
            id: '1',
            configured: true,
            single: true,
            teams: { 1: true, 2: true, beide: true },
            summary: { sp: 590, s: 292, u: 79, n: 219, gf: 1492, ga: 1113, pps: 1.62, sieg: 49, seasons: 22 },
            records: {
              wins: [{ date: '2025-05-18', season: '2024/25', home: true, gf: 19, ga: 1, opponent: 'FC Neulautern' }],
              losses: [],
              goals: [],
            },
            streaks: { wins: { best: 20, from: '2025-04-13', to: '2025-11-22', current: 4 } },
            homeAway: { home: { sp: 300 }, away: { sp: 290 }, total: { sp: 590 } },
            grid: {
              grid: [
                [1, 2],
                [3, 4],
              ],
              max: 4,
              most: { gf: 1, ga: 1, n: 4 },
            },
            seasons: [
              {
                season: '2026/27',
                year: 2026,
                league: 'Kreisliga B4',
                place: 1,
                teams: 15,
                sp: 14,
                s: 12,
                u: 0,
                n: 2,
                gf: 80,
                ga: 15,
                pts: 36,
                pps: 2.57,
                running: true,
              },
            ],
            seasonHighlights: { best: { season: '2024/25' }, worst: null },
            opponents: [{ name: 'Spvgg Oedheim', sp: 20, s: 10, u: 5, n: 5, gf: 40, ga: 30, pps: 1.75 }],
            opponentHighlights: {
              favourite: { name: 'Spvgg Oedheim', sp: 20, s: 10, u: 5, n: 5, gf: 40, ga: 30, pps: 1.75 },
              bogey: null,
            },
          },
        }),
      ),
    );
    const t = await fetchTeamStats('1', { Authorization: 'Bearer x' });
    expect(t.summary).toMatchObject({ sp: 590, pps: 1.62, seasons: 22 });
    expect(t.streaks.wins).toEqual({ best: 20, from: '2025-04-13', to: '2025-11-22', current: 4 });
    expect(t.streaks.losses).toBeUndefined();
    expect(t.records.wins[0]).toMatchObject({ opponent: 'FC Neulautern', gf: 19 });
    expect(t.grid).toEqual({
      grid: [
        [1, 2],
        [3, 4],
      ],
      most: { gf: 1, ga: 1, n: 4 },
    });
    expect(t.seasons[0]).toMatchObject({ place: 1, pts: 36, running: true });
    expect(t.bestSeason).toBe('2024/25');
    expect(t.worstSeason).toBeNull();
    expect(t.favourite?.name).toBe('Spvgg Oedheim');
    expect(t.available).toEqual({ '1': true, '2': true, beide: true });
  });
});

describe('statistics helpers', () => {
  const p = (id: number, name: string, tore: number) => ({
    id,
    name,
    sp: 0,
    s11: 0,
    ein: 0,
    aus: 0,
    min: 0,
    s: 0,
    u: 0,
    n: 0,
    tore,
    gk: 0,
    grk: 0,
    rk: 0,
    kt: 0,
    kap: 0,
  });

  it('builds a top list without zeros, ties by name, bars relative to the leader', () => {
    const list = topList([p(1, 'Zeno', 10), p(2, 'Anton', 10), p(3, 'Max', 5), p(4, 'Null', 0)], 'tore');
    expect(list.map((x) => x.player.name)).toEqual(['Anton', 'Zeno', 'Max']);
    expect(list.map((x) => x.width)).toEqual([100, 100, 50]);
    expect(positions(list.map((x) => x.value))).toEqual([1, 1, 3]);
  });

  it('folds names like the server search', () => {
    expect(fold('  Müller ')).toBe('muller');
    expect(fold('Strauß')).toBe('strauss');
  });
});

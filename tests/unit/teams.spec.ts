import { describe, expect, it } from 'vitest';
import { toMatch } from '@/api/matches';
import { fetchRanking, fetchSquad, fetchTeam, fetchTeams, fetchTeamStats } from '@/api/teams';
import { groupByPosition, initials, splitMatches, teamMark } from '@/utils/team';
import { API, match, rankingDoc, teamSummary } from '../mocks/fixtures';
import { http, HttpResponse, server } from '../mocks/server';

describe('teams API', () => {
  it('reads team summaries and drops unknown form values', async () => {
    server.use(
      http.get(`${API}scdapp/teams`, () =>
        HttpResponse.json({
          data: [{ type: 'teams', id: '1', attributes: teamSummary(1, { form: ['S', 'X', 'N'] }) }],
        }),
      ),
    );
    const [team] = await fetchTeams();
    expect(team).toMatchObject({ id: 1, label: '1. Mannschaft', rank: 1, points: 36, form: ['S', 'N'] });
    expect(team!.season).toEqual({ projectId: 31, season: '2026/27', competition: 'Kreisliga B4' });
  });

  it('reads the seasons of a team', async () => {
    server.use(
      http.get(`${API}scdapp/teams/1`, () =>
        HttpResponse.json({
          data: {
            type: 'teams',
            id: '1',
            attributes: {
              ...teamSummary(1),
              seasons: [{ projectId: 31, season: '2026/27', competition: 'Kreisliga B4', rank: 1, teams: 15 }],
            },
          },
        }),
      ),
    );
    expect((await fetchTeam(1)).seasons).toEqual([
      { projectId: 31, season: '2026/27', competition: 'Kreisliga B4', rank: 1, teams: 15 },
    ]);
  });

  it('reads the overview info and tolerates its absence', async () => {
    server.use(
      http.get(`${API}scdapp/teams/1`, () =>
        HttpResponse.json({
          data: {
            type: 'teams',
            id: '1',
            attributes: {
              ...teamSummary(1),
              info: {
                trainers: [{ name: 'Max Trainer', role: 'Trainer', image: null }, { name: '' }],
                email: 'team@example.org',
                times: [{ day: 'Di', time: '18:45 – 20:30', place: 'Sportplatz' }],
                timesNote: '',
                news: [],
              },
            },
          },
        }),
      ),
      http.get(`${API}scdapp/teams/2`, () =>
        HttpResponse.json({ data: { type: 'teams', id: '2', attributes: teamSummary(2) } }),
      ),
    );
    const info = (await fetchTeam(1)).info;
    expect(info.trainers).toEqual([{ name: 'Max Trainer', role: 'Trainer', image: null }]);
    expect(info.times[0]).toEqual({ day: 'Di', time: '18:45 – 20:30', place: 'Sportplatz' });
    expect((await fetchTeam(2)).info).toEqual({ trainers: [], email: '', times: [], timesNote: '', news: [] });
  });

  it('reads the team statistics', async () => {
    server.use(
      http.get(`${API}scdapp/teams/1/stats`, () =>
        HttpResponse.json({
          data: {
            type: 'teamstats',
            id: '1-31',
            attributes: {
              season: { projectId: 31, season: '2026/27', competition: 'Kreisliga B4' },
              totals: { rank: 1, played: 14, won: 11, draw: 3, lost: 0, goalsFor: 71, goalsAgainst: 6, points: 36 },
              scorers: [{ person: { id: 12, name: 'Leon Vorlage' }, goals: 18 }],
              minutes: [{ person: { id: 12, name: 'Leon Vorlage' }, minutes: 1170 }],
              cards: [{ person: { id: 13, name: 'Ben Beispiel' }, yellow: 2, yellowRed: 0, red: 1, total: 3 }],
            },
          },
        }),
      ),
    );
    const stats = await fetchTeamStats(1);
    expect(stats.totals).toMatchObject({ points: 36, goalsFor: 71 });
    expect(stats.scorers).toEqual([{ person: { id: 12, name: 'Leon Vorlage' }, goals: 18 }]);
    expect(stats.cards[0]).toMatchObject({ red: 1, total: 3 });
  });

  it('asks for a past season with filter[season]', async () => {
    let seen: string | null = 'unset';
    server.use(
      http.get(`${API}scdapp/teams/1/ranking`, ({ request }) => {
        seen = new URL(request.url).searchParams.get('filter[season]');
        return HttpResponse.json(rankingDoc(1, 20, '2025/26'));
      }),
    );
    const current = await fetchRanking(1);
    expect(seen).toBeNull();
    expect(current.rows[0]).toMatchObject({ rank: 1, own: true, goalDiff: 65 });
    await fetchRanking(1, 20);
    expect(seen).toBe('20');
  });

  it('reads the squad with season meta', async () => {
    server.use(
      http.get(`${API}scdapp/persons`, ({ request }) => {
        expect(new URL(request.url).searchParams.get('filter[team]')).toBe('1');
        return HttpResponse.json({
          data: [
            {
              type: 'persons',
              id: '11',
              attributes: {
                name: 'Leon Vorlage',
                firstname: 'Leon',
                lastname: 'Vorlage',
                image: null,
                position: 'Sturm',
                jerseyNumber: 9,
                hidden: false,
              },
            },
          ],
          meta: { season: { projectId: 31, season: '2026/27', competition: 'Kreisliga B4' } },
        });
      }),
    );
    const squad = await fetchSquad(1);
    expect(squad.season.season).toBe('2026/27');
    expect(squad.players[0]).toMatchObject({ id: 11, jerseyNumber: 9, position: 'Sturm' });
  });
});

describe('team helpers', () => {
  const m = (id: number, extra: Record<string, unknown>) => toMatch({ ...match(id, extra).attributes, id: String(id) });

  it('splits upcoming (soonest first) and results (newest first)', () => {
    const { upcoming, results } = splitMatches([
      m(1, { date: '2026-11-01T14:30:00+01:00', status: 'finished' }),
      m(2, { date: '2026-12-20T14:30:00+01:00', status: 'scheduled' }),
      m(3, { date: '2026-12-13T14:30:00+01:00', status: 'scheduled' }),
      m(4, { date: '2026-11-08T14:30:00+01:00', status: 'pending' }),
    ]);
    expect(upcoming.map((x) => x.id)).toEqual([3, 2]);
    expect(results.map((x) => x.id)).toEqual([4, 1]);
  });

  it('groups the squad by position, keeping the server order', () => {
    const p = (id: number, position: string) => ({
      id,
      name: '',
      firstname: '',
      lastname: '',
      image: null,
      position,
      jerseyNumber: null,
      hidden: false,
    });
    const groups = groupByPosition([p(1, 'Tor'), p(2, 'Abwehr'), p(3, ''), p(4, 'Abwehr')], 'Weitere');
    expect(groups.map((g) => [g.position, g.players.map((x) => x.id)])).toEqual([
      ['Tor', [1]],
      ['Abwehr', [2, 4]],
      ['Weitere', [3]],
    ]);
  });

  it('builds avatar marks', () => {
    expect(initials('Max', 'Mustermann')).toBe('MM');
    expect(initials('', '', 'Leon Vorlage')).toBe('LV');
    expect(teamMark('2.', '2. Mannschaft')).toBe('II');
    expect(teamMark('', 'Alte Herren')).toBe('A');
  });
});

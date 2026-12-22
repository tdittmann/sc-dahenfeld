// @vitest-environment jsdom
import { IonicVue } from '@ionic/vue';
import { mount, RouterLinkStub } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { toMatch } from '@/api/matches';
import { clearStorageForTests } from '@/native/storage';
import TeamView from '@/views/TeamView.vue';
import { match, teamSummary } from '../mocks/fixtures';

const api = vi.hoisted(() => ({
  fetchTeam: vi.fn(),
  fetchRanking: vi.fn(),
  fetchTeamMatches: vi.fn(),
  fetchSquad: vi.fn(),
  fetchTeamStats: vi.fn(),
}));
vi.mock('@/api/teams', () => api);
vi.mock('vue-router', async (orig) => ({ ...(await orig<object>()), useRoute: () => ({ query: {} }) }));
vi.mock('@ionic/vue', async (orig) => {
  const actual = await orig<typeof import('@ionic/vue')>();
  const { onMounted } = await import('vue');
  return { ...actual, onIonViewWillEnter: (fn: () => void) => onMounted(fn) };
});

const current = { projectId: 31, season: '2026/27', competition: 'Kreisliga B4' };
const past = { projectId: 20, season: '2025/26', competition: 'Kreisliga B4' };
const row = (rank: number, name: string, own = false) => ({
  rank,
  teamId: rank,
  name,
  logo: null,
  played: 14,
  won: 0,
  draw: 0,
  lost: 0,
  goalsFor: 0,
  goalsAgainst: 0,
  goalDiff: own ? 65 : -3,
  points: 30 - rank,
  own,
});

async function mountView() {
  const w = mount(TeamView, {
    props: { id: '1' },
    global: { plugins: [IonicVue], stubs: { RouterLink: RouterLinkStub, AppBar: true } },
  });
  await vi.waitFor(() => expect(w.find('.skel-row').exists()).toBe(false));
  return w;
}

describe('Mannschaft', () => {
  beforeEach(async () => {
    await clearStorageForTests();
    setActivePinia(createPinia());
    api.fetchTeam.mockReset().mockResolvedValue({
      ...teamSummary(1),
      season: current,
      seasons: [
        { ...current, rank: 1, teams: 15 },
        { ...past, rank: 2, teams: 14 },
      ],
      info: {
        trainers: [{ name: 'Max Trainer', role: 'Trainer', image: null }],
        email: 'team@example.org',
        times: [{ day: 'Di', time: '18:45 – 20:30', place: 'Sportplatz' }],
        timesNote: 'Einfach vorbeikommen.',
        news: [],
      },
    });
    api.fetchTeamStats.mockReset().mockImplementation(async (_id: number, season?: number) => ({
      season: season === 20 ? past : current,
      totals: { rank: 1, played: 14, won: 11, draw: 3, lost: 0, goalsFor: 71, goalsAgainst: 6, points: 36 },
      scorers: [
        { person: { id: 12, name: 'Leon Vorlage' }, goals: 18 },
        { person: { id: 13, name: 'Ben Beispiel' }, goals: 9 },
      ],
      minutes: [],
      cards: [],
    }));
    api.fetchRanking
      .mockReset()
      .mockImplementation(async (_id: number, season?: number) =>
        season === 20
          ? { season: past, matches: 182, rows: [row(1, 'TSV Beispielhausen'), row(2, 'SC Dahenfeld', true)] }
          : { season: current, matches: 14, rows: [row(1, 'SC Dahenfeld', true), row(2, 'TSV Beispielhausen')] },
      );
    api.fetchTeamMatches.mockReset().mockResolvedValue({
      season: current,
      matches: [
        toMatch({
          ...match(1, {
            status: 'finished',
            result: { home: 4, away: 1 },
            outcome: 'S',
            date: '2026-12-11T19:30:00+01:00',
          }).attributes,
          id: '1',
        }),
        toMatch({ ...match(2, { date: '2026-12-13T14:30:00+01:00' }).attributes, id: '2' }),
      ],
    });
    api.fetchSquad.mockReset().mockResolvedValue({
      season: current,
      players: [
        {
          id: 11,
          name: 'Max Mustermann',
          firstname: 'Max',
          lastname: 'Mustermann',
          image: null,
          position: 'Tor',
          jerseyNumber: 1,
          hidden: false,
        },
        {
          id: 12,
          name: 'Leon Vorlage',
          firstname: 'Leon',
          lastname: 'Vorlage',
          image: null,
          position: 'Sturm',
          jerseyNumber: 9,
          hidden: false,
        },
      ],
    });
  });

  it('opens on the overview with the tabs of the website team page', async () => {
    const w = await mountView();
    await vi.waitFor(() =>
      expect(w.findAll('[role="tab"]').map((t) => t.text())).toEqual([
        'Übersicht',
        'Tabelle',
        'Spielplan',
        'Kader',
        'Statistik',
        'Historie',
      ]),
    );
    expect(w.find('[role="tab"][aria-selected="true"]').text()).toBe('Übersicht');
    const heads = w.findAll('.block-head h2').map((h) => h.text());
    expect(heads).toEqual(
      expect.arrayContaining(['Nächstes Spiel', 'Letztes Spiel', 'Tabelle', 'Trainer & Kontakt', 'Trainingszeiten']),
    );
    expect(w.text()).toContain('Max Trainer');
    expect(w.text()).toContain('18:45 – 20:30');
    expect(w.find('tr.is-us').text()).toContain('SC Dahenfeld');
  });

  it('shows the table with the own team highlighted', async () => {
    const w = await mountView();
    await w.find('#tab-table').trigger('click');
    expect(w.find('.data-note').text()).toBe('Kreisliga B4 · Saison 2026/27 · nach 14 Spielen');
    const us = w.find('tr.is-us');
    expect(us.text()).toContain('SC Dahenfeld');
    expect(us.text()).toContain('+65');
    expect(w.findAll('tbody tr')[1]!.text()).toContain('−3');
  });

  it('shows upcoming matches and results on the Spiele tab', async () => {
    const w = await mountView();
    await w.find('#tab-matches').trigger('click');
    await vi.waitFor(() =>
      expect(w.findAll('.block-head h2').map((h) => h.text())).toEqual(['Nächste Spiele', 'Ergebnisse']),
    );
    expect(w.find('.score').text()).toBe('4:1');
  });

  it('groups the squad by position', async () => {
    const w = await mountView();
    await w.find('#tab-squad').trigger('click');
    await vi.waitFor(() => expect(w.findAll('.block-head h2').map((h) => h.text())).toEqual(['Tor', 'Sturm']));
    expect(w.findAll('.avatar').map((a) => a.text())).toEqual(['MM', 'LV']);
  });

  it('shows totals and scorers on the Statistik tab', async () => {
    const w = await mountView();
    await vi.waitFor(() => expect(w.find('#tab-stats').exists()).toBe(true));
    await w.find('#tab-stats').trigger('click');
    expect(w.findAll('.kpis b').map((b) => b.text())).toEqual(['36', '11', '71', '6']);
    expect(w.findAll('.rank__name').map((n) => n.text())).toEqual(['Leon Vorlage', 'Ben Beispiel']);
  });

  it('hides tabs without data', async () => {
    api.fetchSquad.mockResolvedValue({ season: current, players: [] });
    api.fetchTeamMatches.mockResolvedValue({ season: current, matches: [] });
    const w = await mountView();
    await vi.waitFor(() =>
      expect(w.findAll('[role="tab"]').map((t) => t.text())).toEqual(['Übersicht', 'Tabelle', 'Statistik', 'Historie']),
    );
  });

  it('switches all tabs to a past season from Historie and back', async () => {
    const w = await mountView();
    await w.find('#tab-history').trigger('click');
    const seasons = w.findAll('.row--btn');
    expect(seasons).toHaveLength(1);
    expect(seasons[0]!.text()).toContain('Saison 2025/26');
    expect(seasons[0]!.text()).toContain('Kreisliga B4 · Platz 2');

    await seasons[0]!.trigger('click');
    await vi.waitFor(() => expect(w.find('[role="tab"][aria-selected="true"]').text()).toBe('Tabelle'));
    // Past seasons have no Übersicht.
    expect(w.find('#tab-overview').exists()).toBe(false);
    await vi.waitFor(() => expect(w.find('.data-note').text()).toContain('Saison 2025/26'));
    expect(api.fetchRanking).toHaveBeenLastCalledWith(1, 20, expect.anything());
    expect(w.find('.notice').text()).toContain('Ansicht: Saison 2025/26');

    await w.find('#tab-matches').trigger('click');
    await vi.waitFor(() => expect(api.fetchTeamMatches).toHaveBeenLastCalledWith(1, 20, expect.anything()));

    await w.find('.season-reset').trigger('click');
    await vi.waitFor(() => expect(w.find('.notice').exists()).toBe(false));
    expect(w.find('#tab-overview').exists()).toBe(true);
  });

  it('moves between tabs with the arrow keys', async () => {
    const w = await mountView();
    await w.find('[role="tablist"]').trigger('keydown', { key: 'ArrowRight' });
    expect(w.find('[role="tab"][aria-selected="true"]').text()).toBe('Tabelle');
    await w.find('[role="tablist"]').trigger('keydown', { key: 'ArrowLeft' });
    await w.find('[role="tablist"]').trigger('keydown', { key: 'ArrowLeft' });
    expect(w.find('[role="tab"][aria-selected="true"]').text()).toBe('Historie');
  });
});

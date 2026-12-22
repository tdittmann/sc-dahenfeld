// @vitest-environment jsdom
import { IonicVue } from '@ionic/vue';
import { mount, RouterLinkStub } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { clearStorageForTests } from '@/native/storage';
import PersonView from '@/views/PersonView.vue';

const api = vi.hoisted(() => ({ fetchPerson: vi.fn() }));
vi.mock('@/api/persons', () => api);
vi.mock('@ionic/vue', async (orig) => {
  const actual = await orig<typeof import('@ionic/vue')>();
  const { onMounted } = await import('vue');
  return { ...actual, onIonViewWillEnter: (fn: () => void) => onMounted(fn) };
});

const stats = (matches: number, goals: number, minutes: number, yellow = 0, yellowRed = 0) => ({
  matches,
  starts: matches,
  substitutedIn: 0,
  substitutedOut: 0,
  minutes,
  goals,
  yellowCards: yellow,
  yellowRedCards: yellowRed,
  redCards: 0,
});
const team = { id: 1, label: '1. Mannschaft', badge: '1.' };
const game = {
  id: 501,
  date: '2026-11-29T14:30:00+01:00',
  home: 'SGM Widdern/Olnhausen',
  away: 'SC Dahenfeld',
  isHome: false,
  result: { home: 0, away: 5 },
  outcome: 'S',
  minutes: 90,
  started: true,
  goals: 2,
  yellowCards: 1,
  yellowRedCards: 0,
  redCards: 0,
};
const s2627 = {
  ...stats(14, 19, 1183, 2),
  projectId: 31,
  season: '2026/27',
  competition: 'Kreisliga B4',
  team,
  games: [game],
  teamMatches: 15,
};
const s2526 = {
  ...stats(27, 31, 2300, 3, 1),
  projectId: 20,
  season: '2025/26',
  competition: 'Kreisliga B4',
  team,
  games: [{ ...game, id: 401 }],
  teamMatches: null,
};

function person(extra: Record<string, unknown> = {}) {
  return {
    id: 11,
    name: 'Leon Vorlage',
    firstname: 'Leon',
    lastname: 'Vorlage',
    image: null,
    position: 'Sturm',
    jerseyNumber: 9,
    team,
    hidden: false,
    current: s2627,
    seasons: [s2627, s2526],
    career: { ...stats(41, 50, 3483, 5, 1), seasons: 2 },
    ...extra,
  };
}

async function mountView() {
  const w = mount(PersonView, {
    props: { id: '11' },
    global: { plugins: [IonicVue], stubs: { RouterLink: RouterLinkStub, AppBar: true } },
  });
  await vi.waitFor(() => expect(w.find('.skel-row').exists()).toBe(false));
  return w;
}

describe('Person', () => {
  beforeEach(async () => {
    await clearStorageForTests();
    setActivePinia(createPinia());
    api.fetchPerson.mockReset();
  });

  it('shows position, number, team, the current season and all seasons with a total', async () => {
    api.fetchPerson.mockResolvedValue(person());
    const w = await mountView();
    expect(w.find('.eyebrow').text()).toBe('Nr. 9 · Sturm');
    expect(w.find('.avatar').text()).toBe('LV');
    expect(w.findComponent(RouterLinkStub).props('to')).toEqual({ name: 'team', params: { id: 1 } });
    // Hero: appearances of the team's matches, minutes, goals, cards (yellow · yellow-red · red).
    expect(w.findAll('.person-stats dd').map((b) => b.text())).toEqual(['14/15', '1.183′', '19', '200']);
    // Saison im Detail: starts/games, substitutions, minutes per match, minutes per goal.
    expect(w.findAll('.kpis b').map((b) => b.text())).toEqual(['14/14', '0', '85′', '62′']);
    // Matches of the season.
    const match = w.find('.rows .row');
    expect(match.text()).toContain('SGM Widdern/Olnhausen');
    expect(match.text()).toContain('90′ · Startelf · 2 Tore');
    expect(match.find('.score').text()).toBe('0:5');
    // Stationen: Sp., Start, Min., Tore, Karten; the row opens its matches.
    const career = () =>
      w.findAll('table.career > tbody > tr').map((r) => r.findAll(':scope > td').map((c) => c.text()));
    expect(career()[1]!.slice(1)).toEqual(['27', '27', '2.300′', '31', '310']);
    await w.findAll('.career__toggle')[1]!.trigger('click');
    expect(w.find('.career__games').exists()).toBe(true);
    expect(w.find('tfoot').text()).toContain('Gesamt');
    expect(w.find('tfoot').text()).toContain('50');
  });

  it('handles a player without matches', async () => {
    api.fetchPerson.mockResolvedValue(person({ current: null, seasons: [], jerseyNumber: null }));
    const w = await mountView();
    expect(w.find('.eyebrow').text()).toBe('Sturm');
    expect(w.find('.data-note').text()).toBe('In dieser Saison noch keine Einsätze.');
    expect(w.find('table').exists()).toBe(false);
  });
});

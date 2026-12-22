// @vitest-environment jsdom
import { IonicVue } from '@ionic/vue';
import { mount, RouterLinkStub } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { toMatchDetail } from '@/api/matches';
import { clearStorageForTests } from '@/native/storage';
import MatchView from '@/views/MatchView.vue';
import { match } from '../mocks/fixtures';

const api = vi.hoisted(() => ({ fetchMatch: vi.fn() }));
vi.mock('@/api/matches', async (orig) => ({ ...(await orig<object>()), fetchMatch: api.fetchMatch }));
vi.mock('@ionic/vue', async (orig) => {
  const actual = await orig<typeof import('@ionic/vue')>();
  const { onMounted } = await import('vue');
  return { ...actual, onIonViewWillEnter: (fn: () => void) => onMounted(fn) };
});

const duel = (id: number, goalsFor: number, goalsAgainst: number, outcome: string) => ({
  id,
  date: '2026-08-23T15:00:00+02:00',
  season: '2026/2027',
  home: true,
  goalsFor,
  goalsAgainst,
  outcome,
});

describe('Spiel (Vorschau)', () => {
  beforeEach(async () => {
    await clearStorageForTests();
    setActivePinia(createPinia());
  });

  it('shows club logos, form & table and the head-to-head before kick-off', async () => {
    const attrs = match(7, { date: '2027-02-28T12:30:00+01:00' }).attributes as Record<string, unknown>;
    api.fetchMatch.mockResolvedValue(
      toMatchDetail({
        ...attrs,
        id: '7',
        home: { ...(attrs.home as object), logo: 'https://example.org/a.png' },
        h2h: {
          count: 6,
          won: 4,
          draw: 1,
          lost: 1,
          goalsFor: 20,
          goalsAgainst: 8,
          pointsPerGame: 2.17,
          best: duel(1, 9, 0, 'S'),
          worst: duel(2, 0, 5, 'N'),
          duels: [1, 2, 3, 4, 5, 6].map((i) => duel(i, 2, 1, 'S')),
        },
        form: {
          home: { rank: 1, points: 36, played: 14, form: ['U', 'S', 'S', 'S', 'S'] },
          away: { rank: 14, points: 4, played: 14, form: ['N', 'N', 'N', 'N', 'N'] },
        },
      }),
    );
    const w = mount(MatchView, {
      props: { id: '7' },
      global: { plugins: [IonicVue], stubs: { RouterLink: RouterLinkStub, AppBar: true } },
    });
    await vi.waitFor(() => expect(w.find('.score-box').exists()).toBe(true));
    expect(w.find('.score-box__logo').attributes('src')).toBe('https://example.org/a.png');
    expect(w.findAll('.block-head h2').map((h) => h.text())).toEqual(
      expect.arrayContaining(['Form & Tabelle', 'Direkter Vergleich']),
    );
    expect(w.findAll('.form-rank').map((r) => r.text())).toEqual(['1.Platz', '14.Platz']);
    expect(w.findAll('.kpis b').map((b) => b.text())).toEqual(['6', '4–1–1', '20:8', '2,17']);
    expect(w.text()).toContain('Höchster Sieg');
    // Last five duels, the rest behind the toggle.
    const toggle = w.find('button.rank-more');
    expect(toggle.text()).toBe('Alle 6 Duelle anzeigen');
    await toggle.trigger('click');
    expect(toggle.text()).toBe('Weniger anzeigen');
  });
});

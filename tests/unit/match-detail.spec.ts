// @vitest-environment jsdom
import { mount, RouterLinkStub } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { toMatchDetail } from '@/api/matches';
import MatchTimeline from '@/components/MatchTimeline.vue';
import { match } from '../mocks/fixtures';

const detail = toMatchDetail({
  ...match(5, { status: 'finished', result: { home: 2, away: 1 }, outcome: 'S' }).attributes,
  id: '5',
  events: [
    { minute: 23, type: 'goal', side: 'home', player: { id: 11, name: 'Leon Vorlage' } },
    { minute: 38, type: 'goal', side: 'away', player: null },
    { minute: 64, type: 'yellow', side: 'home', player: { id: 12, name: 'Paul Krüger' } },
    {
      minute: 70,
      type: 'substitution',
      side: 'home',
      player: { id: 13, name: 'Simon Modell' },
      replaced: { id: 11, name: 'Leon Vorlage' },
    },
    { minute: 88, type: 'goal', side: 'home', player: null },
    { minute: 90, type: 'penalty-shootout', side: 'home', player: null },
  ],
  lineup: {
    home: [{ id: 11, name: 'Leon Vorlage', position: 'Sturm', jerseyNumber: 9, captain: true }, null],
    away: [],
  },
});

describe('match detail', () => {
  it('parses the head-to-head and the form of both sides', () => {
    const preview = toMatchDetail({
      ...match(6).attributes,
      id: '6',
      h2h: {
        count: 2,
        won: 1,
        draw: 0,
        lost: 1,
        goalsFor: 5,
        goalsAgainst: 4,
        pointsPerGame: 1.5,
        best: {
          id: 1,
          date: '2026-08-23T15:00:00+02:00',
          season: '2026/2027',
          home: true,
          goalsFor: 4,
          goalsAgainst: 1,
          outcome: 'S',
        },
        worst: null,
        duels: [
          {
            id: 1,
            date: '2026-08-23T15:00:00+02:00',
            season: '2026/2027',
            home: true,
            goalsFor: 4,
            goalsAgainst: 1,
            outcome: 'S',
          },
          { id: 2, date: null, season: '2025/2026', home: false, goalsFor: 1, goalsAgainst: 3, outcome: 'X' },
        ],
      },
      form: { home: { rank: 1, points: 36, played: 14, form: ['S', 'U', 'Q'] }, away: null },
    });
    expect(preview.h2h).toMatchObject({ count: 2, pointsPerGame: 1.5, worst: null });
    expect(preview.h2h!.duels.map((d) => d.id)).toEqual([1]);
    expect(preview.form).toEqual({ home: { rank: 1, points: 36, played: 14, form: ['S', 'U'] }, away: null });
    expect(detail.h2h).toBeNull();
    expect(detail.form).toBeNull();
  });

  it('parses events and lineup, dropping unknown event types', () => {
    expect(detail.events.map((e) => e.type)).toEqual(['goal', 'goal', 'yellow', 'substitution', 'goal']);
    expect(detail.lineup.home).toEqual([
      { id: 11, name: 'Leon Vorlage', position: 'Sturm', jerseyNumber: 9, captain: true },
    ]);
  });

  it('shows the Spielverlauf with running score, Gegentor, cards and substitutions', () => {
    const w = mount(MatchTimeline, { props: { match: detail }, global: { stubs: { RouterLink: RouterLinkStub } } });
    const rows = w.findAll('.timeline-ev').map((r) =>
      [...r.element.children]
        .map((c) => c.textContent?.trim())
        .filter(Boolean)
        .join(' ')
        .replace(/\s+/g, ' '),
    );
    expect(rows).toEqual([
      '23′ Leon Vorlage 1:0',
      '38′ Gegentor 1:1',
      '64′ Paul Krüger Gelbe Karte',
      '70′ Simon Modell Wechsel für Leon Vorlage',
      '88′ Tor 2:1',
    ]);
    expect(w.findAllComponents(RouterLinkStub)[0]!.props('to')).toEqual({
      name: 'person',
      params: { id: 11 },
      query: { season: '3' },
    });
  });
});

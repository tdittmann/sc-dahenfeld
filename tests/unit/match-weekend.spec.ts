// @vitest-environment jsdom
import { mount, RouterLinkStub } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { toMatch } from '@/api/matches';
import MatchWeekend from '@/components/MatchWeekend.vue';
import { match } from '../mocks/fixtures';

const m = (id: number, extra: Record<string, unknown> = {}) =>
  toMatch({ ...match(id, extra).attributes, id: String(id) });

function render(matches: ReturnType<typeof m>[]) {
  return mount(MatchWeekend, {
    props: { weekend: { from: '2026-12-11', to: '2026-12-13', matches } },
    global: { stubs: { RouterLink: RouterLinkStub } },
  });
}

describe('Spielwochenende block (M-13)', () => {
  it('shows one row per match with time, badge, opponent and H/A', () => {
    const w = render([
      m(1, { date: '2026-12-13T12:15:00+01:00', team: { id: 2, label: '2. Mannschaft', badge: '2.' } }),
      m(2, {
        away: { teamId: 1, name: 'SC Dahenfeld', logo: null, own: true },
        home: { teamId: 9, name: 'TSV Heinsheim', logo: null, own: false },
      }),
    ]);
    expect(w.find('.mw__label').text()).toBe('Spielwochenende · So, 13.12.');
    const rows = w.findAll('.mw__row');
    expect(rows).toHaveLength(2);
    expect(rows[0]!.text()).toContain('12:15');
    expect(rows[0]!.text()).toContain('2.');
    expect(rows[0]!.find('.mw__ha').text()).toBe('H');
    expect(rows[1]!.find('.mw__opp').text()).toContain('TSV Heinsheim');
    expect(rows[1]!.find('.mw__ha').text()).toBe('A');
    expect(rows[1]!.attributes('aria-label')).toBe('1. Mannschaft, So 14:30 Uhr, Auswärts gegen TSV Heinsheim');
  });

  it('shows Läuft, Ergebnis folgt and the result with S/U/N', () => {
    const w = render([
      m(1, { status: 'live' }),
      m(2, { status: 'pending' }),
      m(3, { status: 'finished', result: { home: 3, away: 1 }, outcome: 'S' }),
    ]);
    const rows = w.findAll('.mw__row');
    expect(rows[0]!.find('.mw__when').text()).toBe('Läuft');
    expect(rows[1]!.find('.mw__when').text()).toBe('Ergebnis folgt');
    expect(rows[2]!.find('.mw__when').text()).toBe('3:1');
    expect(rows[2]!.find('.result-chip').text()).toBe('S');
    expect(rows[2]!.attributes('aria-label')).toContain('Ergebnis 3:1, Sieg');
  });

  it('shows the weekday above the time when matches are on different days', () => {
    const w = render([m(1, { date: '2026-12-12T15:00:00+01:00' }), m(2)]);
    expect(w.find('.mw__label').text()).toBe('Spielwochenende · Sa/So, 12.–13.12.');
    expect(w.findAll('.mw__day').map((d) => d.text())).toEqual(['Sa', 'So']);
  });
});

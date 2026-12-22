import { describe, expect, it } from 'vitest';
import { fetchCalendar } from '@/api/calendar';
import type { CalendarItem } from '@/models/calendar';
import { addMonths, initialDay, itemsByDay, monthGrid, monthLabel } from '@/utils/calendar';
import { API, match } from '../mocks/fixtures';
import { http, HttpResponse, server } from '../mocks/server';

const event = (id: number, date: string, endDate: string | null = null) => ({
  type: 'calendar',
  id: `event-${id}`,
  attributes: {
    kind: 'event',
    date,
    hasTime: false,
    event: { id, title: `Fest ${id}`, endDate, place: 'Sportheim', image: null },
  },
});

describe('calendar helpers', () => {
  it('builds a Monday-first grid with outside days', () => {
    const grid = monthGrid('2026-12');
    expect(grid[0]).toEqual({ day: '2026-11-30', num: 30, inMonth: false });
    expect(grid.at(-1)).toEqual({ day: '2027-01-03', num: 3, inMonth: false });
    expect(grid).toHaveLength(35);
    expect(grid.filter((d) => d.inMonth)).toHaveLength(31);
  });

  it('steps months across years and labels them in German', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2027-01', -1)).toBe('2026-12');
    expect(monthLabel('2026-12')).toBe('Dezember 2026');
  });

  it('lists a multi-day event on every day it covers', async () => {
    server.use(
      http.get(`${API}scdapp/calendar`, ({ request }) => {
        expect(new URL(request.url).searchParams.get('month')).toBe('2026-12');
        return HttpResponse.json({
          data: [
            {
              type: 'calendar',
              id: 'match-1',
              attributes: {
                kind: 'match',
                date: '2026-12-13T14:30:00+01:00',
                hasTime: true,
                match: { ...match(1).attributes, id: 1 },
              },
            },
            event(7, '2026-12-12T00:00:00+01:00', '2026-12-14'),
            { type: 'calendar', id: 'x-1', attributes: { kind: 'hologram', date: '2026-12-13T10:00:00+01:00' } },
          ],
          meta: { month: '2026-12' },
        });
      }),
    );
    const items = await fetchCalendar('2026-12');
    expect(items.map((i) => i.key)).toEqual(['match-1', 'event-7']);
    const byDay = itemsByDay(items);
    expect(byDay.get('2026-12-12')!.map((i) => i.key)).toEqual(['event-7']);
    expect(byDay.get('2026-12-13')!.map((i) => i.key)).toEqual(['match-1', 'event-7']);
    expect(byDay.get('2026-12-14')!.map((i) => i.key)).toEqual(['event-7']);
    expect(byDay.has('2026-12-15')).toBe(false);
  });

  it('opens the wanted day, else today, else the first day with entries', () => {
    const byDay = new Map<string, CalendarItem[]>([['2027-01-09', []]]);
    expect(initialDay('2026-12', byDay, '2026-12-13', '2026-12-12')).toBe('2026-12-13');
    expect(initialDay('2026-12', byDay, null, '2026-12-12')).toBe('2026-12-12');
    expect(initialDay('2027-01', byDay, null, '2026-12-12')).toBe('2027-01-09');
    expect(initialDay('2027-02', byDay, null, '2026-12-12')).toBe('2027-02-01');
  });
});

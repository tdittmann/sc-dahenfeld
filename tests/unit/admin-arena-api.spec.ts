import { describe, expect, it } from 'vitest';
import { fetchArena } from '@/api/stats';
import { monthJson, weekJson } from '../mocks/arena';
import { API } from '../mocks/fixtures';
import { http, HttpResponse, server } from '../mocks/server';

describe('fetchArena', () => {
  it('sends period, date and token and maps the answer (0 % stays 0, null stays null)', async () => {
    let url = '';
    let auth = '';
    server.use(
      http.get(`${API}scdstats/arena`, ({ request }) => {
        url = request.url;
        auth = request.headers.get('Authorization') ?? '';
        return HttpResponse.json({ data: monthJson });
      }),
    );
    const a = await fetchArena('month', '2026-12-01', { Authorization: 'Bearer scd1.x' });
    expect(url).toBe(`${API}scdstats/arena?period=month&date=2026-12-01`);
    expect(auth).toBe('Bearer scd1.x');
    expect(a.period).toMatchObject({ type: 'month', label: 'Dezember 2026', sub: 'bis heute', prev: null, next: null });
    expect(a.kpis.booked).toBe(40.5);
    expect(a.comparison).toBeNull();
    expect(a.grid.type).toBe('heat');
    const cells = a.grid.type === 'heat' ? a.grid.cells : [];
    expect(cells.find((c) => c.weekday === 2)?.percent).toBe(0);
    expect(cells.find((c) => c.weekday === 7)?.percent).toBeNull();
  });

  it('turns unknown slot states into "unknown"', async () => {
    const odd = structuredClone(weekJson);
    (odd.grid.days[0]!.states as Record<string, string>)['17:00'] = 'weird';
    server.use(http.get(`${API}scdstats/arena`, () => HttpResponse.json({ data: odd })));
    const a = await fetchArena('week', null, {});
    expect(a.grid.type === 'states' && a.grid.days[0]!.states['17:00']).toBe('unknown');
  });
});

import { describe, expect, it } from 'vitest';
import { fetchEvent, fetchEvents } from '@/api/events';
import { dayDate, formatLongDate } from '@/utils/dates';
import { API } from '../mocks/fixtures';
import { http, HttpResponse, server } from '../mocks/server';

const ev = (id: number, attrs: Record<string, unknown>) => ({
  type: 'events',
  id: String(id),
  attributes: {
    title: `Event ${id}`,
    date: '2026-12-13',
    endDate: null,
    time: null,
    hasTime: false,
    today: false,
    place: '',
    image: null,
    imageAlt: '',
    teaser: '',
    ...attrs,
  },
});

describe('events API', () => {
  it('reads upcoming events and the year, dropping invalid dates and times', async () => {
    let when: string | null = 'unset';
    server.use(
      http.get(`${API}scdevents/events`, ({ request }) => {
        when = new URL(request.url).searchParams.get('filter[when]');
        return HttpResponse.json({
          data: [
            ev(1, { time: '17:00', place: 'Sportgelände' }),
            ev(2, { date: 'kaputt' }),
            ev(3, { endDate: '2026-12-14', time: '25 Uhr' }),
          ],
          meta: { when: 'upcoming', year: 2026 },
        });
      }),
    );
    const list = await fetchEvents('upcoming');
    expect(when).toBeNull();
    expect(list.year).toBe(2026);
    expect(list.items.map((e) => e.id)).toEqual([1, 3]);
    expect(list.items[0]).toMatchObject({ time: '17:00', place: 'Sportgelände', endDate: null });
    expect(list.items[1]).toMatchObject({ time: null, endDate: '2026-12-14' });

    await fetchEvents('past');
    expect(when).toBe('past');
  });

  it('reads an event with its HTML', async () => {
    server.use(
      http.get(`${API}scdevents/events/5`, () =>
        HttpResponse.json({ data: ev(5, { html: '<p>Hallo</p>', url: 'https://sc-dahenfeld.de/x' }) }),
      ),
    );
    expect(await fetchEvent(5)).toMatchObject({ id: 5, html: '<p>Hallo</p>', date: '2026-12-13' });
  });

  it('formats club days without shifting them', () => {
    expect(formatLongDate(dayDate('2027-03-12'))).toBe('Freitag, 12.03.2027');
  });
});

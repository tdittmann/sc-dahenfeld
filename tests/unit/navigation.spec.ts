import { describe, expect, it } from 'vitest';
import { toGroups } from '@/api/navigation';
import { entryTarget } from '@/router/targets';
import { navigation } from '../mocks/fixtures';

describe('navigation', () => {
  const groups = toGroups(navigation.data.attributes.groups);

  it('drops unknown entry types and empty groups', () => {
    expect(groups.map((g) => g.title)).toEqual(['SC Dahenfeld', 'motsch.Arena']);
    expect(groups[0]!.items.map((e) => e.title)).toEqual(['News', 'Veranstaltungen']);
  });

  it('maps entries to routes or browser URLs', () => {
    const [news, events] = groups[0]!.items;
    const [arena, booking] = groups[1]!.items;
    expect(entryTarget(news!)).toEqual({ route: { name: 'news', query: { m: '201' } } });
    expect(entryTarget(events!)).toEqual({ route: { name: 'events', query: { m: '202' } } });
    expect(entryTarget(arena!)).toEqual({ route: { name: 'article', params: { id: 77 }, query: { m: '204' } } });
    expect(entryTarget(booking!)).toEqual({ url: 'https://booking.example/' });
    expect(booking!.highlight).toBe(true);
  });
});

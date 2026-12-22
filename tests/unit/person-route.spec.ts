import { describe, expect, it } from 'vitest';
import { personRoute } from '@/utils/personRoute';

describe('personRoute', () => {
  it('links the newest season without a season', () => {
    expect(personRoute(7)).toEqual({ name: 'person', params: { id: 7 }, query: {} });
    expect(personRoute(7, 0)).toEqual({ name: 'person', params: { id: 7 }, query: {} });
  });
  it('carries a past season as projectId', () => {
    expect(personRoute(7, 14)).toEqual({ name: 'person', params: { id: 7 }, query: { season: '14' } });
  });
});

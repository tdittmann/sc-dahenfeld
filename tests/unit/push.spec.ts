import { describe, expect, it } from 'vitest';
import { routeForPush } from '@/composables/usePush';
import { parsePushData } from '@/native/push';
import { API, match } from '../mocks/fixtures';
import { http, HttpResponse, server } from '../mocks/server';

describe('push payload', () => {
  it('reads the string payloads the server sends (FCM data is strings only)', () => {
    expect(parsePushData({ type: 'article', id: '1804' })).toEqual({ type: 'article', id: 1804 });
    expect(parsePushData({ type: 'matchday', ids: '12,13' })).toEqual({ type: 'matchday', ids: [12, 13] });
    expect(parsePushData({ type: 'matchday', ids: '12' })).toEqual({ type: 'matchday', ids: [12] });
    expect(parsePushData({ type: 'birthday' })).toBeNull();
    expect(parsePushData({ type: 'article', id: 'x' })).toBeNull();
    expect(parsePushData(null)).toBeNull();
  });

  it('routes a tap to the article, the match or the calendar day', async () => {
    server.use(http.get(`${API}scdapp/matches/12`, () => HttpResponse.json({ data: match(12) })));
    expect(await routeForPush({ type: 'article', id: 5 })).toBe('/article/5');
    expect(await routeForPush({ type: 'matchday', ids: [12] })).toBe('/matches/12');
    expect(await routeForPush({ type: 'matchday', ids: [12, 13] })).toBe('/calendar?date=2026-12-13');
  });

  it('falls back to the calendar when the match cannot be loaded', async () => {
    server.use(http.get(`${API}scdapp/matches/99`, () => HttpResponse.error()));
    expect(await routeForPush({ type: 'matchday', ids: [99, 100] })).toBe('/calendar');
  });
});

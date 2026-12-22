import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, buildUrl, request } from '@/api/http';
import { API } from '../mocks/fixtures';
import { http, HttpResponse, server } from '../mocks/server';

describe('buildUrl', () => {
  it('adds nested bracket params and skips undefined values', () => {
    const url = buildUrl('scdapp/articles', { page: { offset: 20, limit: 20 }, filter: undefined, weekend: 'current' });
    expect(url).toBe(`${API}scdapp/articles?page%5Boffset%5D=20&page%5Blimit%5D=20&weekend=current`);
  });
});

describe('request', () => {
  afterEach(() => vi.useRealTimers());

  it('sends the JSON:API Accept header and returns the body', async () => {
    let accept = '';
    server.use(
      http.get(`${API}ping`, ({ request: r }) => {
        accept = r.headers.get('Accept') ?? '';
        return HttpResponse.json({ ok: true });
      }),
    );
    const res = await request<{ ok: boolean }>('ping');
    expect(res.data.ok).toBe(true);
    expect(accept).toBe('application/vnd.api+json');
  });

  it('maps 429 to http4xx with code and Retry-After', async () => {
    server.use(
      http.post(`${API}limited`, () =>
        HttpResponse.json(
          { errors: [{ status: '429', code: 'rate_limited', title: 'Zu viele' }] },
          { status: 429, headers: { 'Retry-After': '120' } },
        ),
      ),
    );
    const err = (await request('limited', { method: 'POST' }).catch((e) => e)) as ApiError;
    expect(err).toBeInstanceOf(ApiError);
    expect(err.kind).toBe('http4xx');
    expect(err.isRateLimited).toBe(true);
    expect(err.code).toBe('rate_limited');
    expect(err.retryAfter).toBe(120);
  });

  it('maps 5xx, broken JSON and network errors', async () => {
    server.use(
      http.get(`${API}boom`, () => new HttpResponse('nope', { status: 503 })),
      http.get(`${API}garbage`, () => new HttpResponse('{not json', { status: 200 })),
      http.get(`${API}down`, () => HttpResponse.error()),
    );
    expect(((await request('boom').catch((e) => e)) as ApiError).kind).toBe('http5xx');
    expect(((await request('garbage').catch((e) => e)) as ApiError).kind).toBe('parse');
    expect(((await request('down').catch((e) => e)) as ApiError).kind).toBe('offline');
  });

  it('times out', async () => {
    server.use(http.get(`${API}slow`, () => new Promise(() => undefined)));
    const err = (await request('slow', { timeout: 20 }).catch((e) => e)) as ApiError;
    expect(err.kind).toBe('timeout');
  });

  it('fails fast when the device is offline', async () => {
    vi.stubGlobal('navigator', { onLine: false });
    const err = (await request('anything').catch((e) => e)) as ApiError;
    expect(err.kind).toBe('offline');
    vi.unstubAllGlobals();
  });
});

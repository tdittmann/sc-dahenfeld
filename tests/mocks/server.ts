import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { API, articlePage, match, navigation } from './fixtures';

export const handlers = [
  http.get(`${API}scdapp/articles`, ({ request }) => {
    const url = new URL(request.url);
    const offset = Number(url.searchParams.get('page[offset]') ?? 0);
    const limit = Number(url.searchParams.get('page[limit]') ?? 20);
    return HttpResponse.json(articlePage(offset, limit, 45));
  }),
  http.get(`${API}scdapp/matches`, () =>
    HttpResponse.json({
      data: [match(2), match(1, { date: '2026-12-13T12:15:00+01:00' })],
      meta: { weekend: { from: '2026-12-11', to: '2026-12-13' } },
    }),
  ),
  http.get(`${API}scdapp/navigation`, () => HttpResponse.json(navigation)),
];

export const server = setupServer(...handlers);
export { http, HttpResponse };

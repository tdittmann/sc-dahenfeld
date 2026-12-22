import { beforeEach, describe, expect, it } from 'vitest';
import { createFeed, mergeById } from '@/stores/news';
import { clearStorageForTests } from '@/native/storage';
import { API, article, articlePage } from '../mocks/fixtures';
import { http, HttpResponse, server } from '../mocks/server';

describe('news feed paging (M-15)', () => {
  beforeEach(async () => {
    await clearStorageForTests();
  });

  it('loads 20 per page until the oldest article', async () => {
    const feed = createFeed();
    await feed.refresh();
    expect(feed.items.value).toHaveLength(20);
    expect(feed.hasMore.value).toBe(true);
    await feed.loadMore();
    await feed.loadMore();
    expect(feed.items.value).toHaveLength(45);
    expect(feed.hasMore.value).toBe(false);
    expect(new Set(feed.items.value.map((a) => a.id)).size).toBe(45);
  });

  it('never shows an article twice when new ones are published while scrolling', async () => {
    const feed = createFeed();
    await feed.refresh();
    // Two new articles shift the server list by two: page 2 now starts with two known ids.
    server.use(http.get(`${API}scdapp/articles`, () => HttpResponse.json(articlePage(18, 20, 45))));
    await feed.loadMore();
    const ids = feed.items.value.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toHaveLength(38);
  });

  it('shows "Ältere Beiträge laden" state on a failed page and recovers', async () => {
    const feed = createFeed();
    await feed.refresh();
    server.use(http.get(`${API}scdapp/articles`, () => new HttpResponse(null, { status: 500 }), { once: true }));
    await feed.loadMore();
    expect(feed.moreError.value?.kind).toBe('http5xx');
    expect(feed.items.value).toHaveLength(20);
    await feed.loadMore();
    expect(feed.moreError.value).toBeNull();
    expect(feed.items.value).toHaveLength(40);
  });

  it('shows the cached first page offline, marked as stale', async () => {
    await createFeed().refresh();
    server.use(http.get(`${API}scdapp/articles`, () => HttpResponse.error()));
    const offline = createFeed();
    await offline.refresh();
    expect(offline.items.value).toHaveLength(20);
    expect(offline.stale.value).toBe(true);
    expect(offline.error.value?.kind).toBe('offline');
    expect(offline.updatedAt.value).toBeTypeOf('number');
  });

  it('without cache shows the error state', async () => {
    server.use(http.get(`${API}scdapp/articles`, () => HttpResponse.error()));
    const feed = createFeed();
    await feed.refresh();
    expect(feed.items.value).toHaveLength(0);
    expect(feed.error.value?.kind).toBe('offline');
    expect(feed.stale.value).toBe(false);
  });

  it('mergeById keeps the first occurrence', () => {
    const a = (id: number) => ({ ...article(id).attributes, id, category: { id: 1, title: '' } }) as never;
    expect(mergeById([a(3), a(2)], [a(2), a(1)]).map((x: { id: number }) => x.id)).toEqual([3, 2, 1]);
  });
});

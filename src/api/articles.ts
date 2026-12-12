import type { Article, ArticleSummary, Page } from '@/models/article';
import { request } from './http';
import { arr, many, num, obj, one, str, strOrNull, type JsonApiDocument } from './jsonapi';

export const PAGE_SIZE = 20;

export function toSummary(a: Record<string, unknown>): ArticleSummary {
  const category = obj(a.category);
  return {
    id: num(a.id),
    title: str(a.title),
    date: strOrNull(a.date),
    author: str(a.author),
    category: { id: num(category.id), title: str(category.title) },
    image: strOrNull(a.image),
    imageAlt: str(a.imageAlt),
    teaser: str(a.teaser),
    hits: num(a.hits),
  };
}

/** News feed (newest first) or one category, paged by 20 (M-15). */
export async function fetchArticles(
  offset = 0,
  categoryId?: number,
  signal?: AbortSignal,
): Promise<Page<ArticleSummary>> {
  const { data } = await request<JsonApiDocument>('scdapp/articles', {
    query: { page: { offset, limit: PAGE_SIZE }, filter: categoryId ? { category: categoryId } : undefined },
    signal,
  });
  const meta = obj(data.meta);
  const items = many(data).map(toSummary);
  const total = num(meta.total, offset + items.length);
  return {
    items,
    total,
    offset,
    limit: PAGE_SIZE,
    hasMore: Boolean(data.links?.next) || offset + items.length < total,
  };
}

export async function fetchArticle(id: number, signal?: AbortSignal): Promise<Article> {
  const { data } = await request<JsonApiDocument>(`scdapp/articles/${id}`, { signal });
  const a = one(data);
  return {
    ...toSummary(a),
    imageFull: strOrNull(a.imageFull) ?? strOrNull(a.image),
    html: str(a.html),
    url: str(a.url),
    news: toPageNews(a.news),
  };
}

/** `news` of a club page: null without a block or without articles. */
export function toPageNews(raw: unknown): Article['news'] {
  if (!raw || typeof raw !== 'object') return null;
  const n = obj(raw);
  const items = arr(n.items).map((i) => toSummary(obj(i)));
  return items.length ? { title: str(n.title), items } : null;
}

/** Counts an app view (`hits_mobile`); failures are irrelevant for the user. */
export async function postArticleHit(id: number): Promise<void> {
  await request(`scdapp/articles/${id}/hit`, { method: 'POST' });
}

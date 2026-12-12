import type { AppPage, NavEntry, NavGroup, NavTarget } from '@/models/navigation';
import { request } from './http';
import { arr, bool, num, obj, one, str, type JsonApiDocument } from './jsonapi';

const PAGES: AppPage[] = ['news', 'calendar', 'teams', 'chronicle', 'profile', 'imprint'];

/** Maps the server's target; returns null for unknown types (the menu can grow before the app does). */
function target(e: Record<string, unknown>): NavTarget | null {
  switch (str(e.type)) {
    case 'article':
      return num(e.articleId) > 0 ? { type: 'article', articleId: num(e.articleId) } : null;
    case 'category':
      return num(e.categoryId) > 0 ? { type: 'category', categoryId: num(e.categoryId) } : null;
    case 'events':
      return { type: 'events' };
    case 'event':
      return num(e.eventId) > 0 ? { type: 'event', eventId: num(e.eventId) } : null;
    case 'page': {
      const page = str(e.page) as AppPage;
      if (!PAGES.includes(page)) return null;
      return num(e.articleId) > 0 ? { type: 'page', page, articleId: num(e.articleId) } : { type: 'page', page };
    }
    case 'team':
      return num(e.teamId) > 0 ? { type: 'team', teamId: num(e.teamId) } : null;
    case 'url':
      return str(e.url) ? { type: 'url', url: str(e.url), external: bool(e.external) } : null;
    case 'web':
      return str(e.url) ? { type: 'web', url: str(e.url) } : null;
    default:
      return null;
  }
}

export function toEntry(raw: unknown): NavEntry | null {
  const e = obj(raw);
  const t = target(e);
  if (!t || num(e.id) <= 0) return null;
  return {
    ...t,
    id: num(e.id),
    title: str(e.title),
    icon: str(e.icon),
    heading: str(e.heading),
    highlight: bool(e.highlight),
  };
}

export function toGroups(raw: unknown): NavGroup[] {
  return arr(raw)
    .map((g) => {
      const group = obj(g);
      return {
        id: num(group.id),
        title: str(group.title),
        icon: str(group.icon),
        items: arr(group.items)
          .map(toEntry)
          .filter((e): e is NavEntry => e !== null),
      };
    })
    .filter((g) => g.items.length > 0);
}

/** Menu "App-Navigation" (M-8). */
export async function fetchNavigation(signal?: AbortSignal): Promise<NavGroup[]> {
  const { data } = await request<JsonApiDocument>('scdapp/navigation', { signal });
  return toGroups(one(data).groups);
}

import type { RouteLocationRaw } from 'vue-router';
import type { NavEntry } from '@/models/navigation';

/** Route or external URL of a menu entry. */
export type EntryTarget = { route: RouteLocationRaw } | { url: string };

/**
 * Menu entry → app route (spec §4.13.8.6/7). `m` = menu item id, so the page can show the
 * favourite star and the entry's heading.
 */
export function entryTarget(entry: NavEntry): EntryTarget {
  const m = String(entry.id);
  switch (entry.type) {
    case 'article':
      return { route: { name: 'article', params: { id: entry.articleId }, query: { m } } };
    case 'category':
      return { route: { name: 'category', params: { id: entry.categoryId }, query: { m } } };
    case 'events':
      return { route: { name: 'events', query: { m } } };
    case 'event':
      return { route: { name: 'event', params: { id: entry.eventId }, query: { m } } };
    case 'team':
      return { route: { name: 'team', params: { id: entry.teamId }, query: { m } } };
    case 'page':
      if (entry.page === 'imprint' && entry.articleId) {
        return { route: { name: 'article', params: { id: entry.articleId }, query: { m } } };
      }
      return { route: { name: entry.page, query: { m } } };
    case 'url':
    case 'web':
      return { url: entry.url };
  }
}

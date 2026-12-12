import { defineStore } from 'pinia';
import { computed, ref, shallowRef } from 'vue';
import { fetchArticles } from '@/api/articles';
import { ApiError } from '@/api/http';
import { fetchWeekend } from '@/api/matches';
import { readCache, writeCache } from '@/composables/cache';
import { useResource } from '@/composables/useResource';
import type { ArticleSummary, Page } from '@/models/article';
import type { MatchWeekend } from '@/models/match';

/** Merges articles, keeping the first occurrence of each id (M-15: never twice, never skipped). */
export function mergeById(current: ArticleSummary[], incoming: ArticleSummary[]): ArticleSummary[] {
  const seen = new Set(current.map((a) => a.id));
  return [...current, ...incoming.filter((a) => !seen.has(a.id) && seen.add(a.id))];
}

/**
 * Paged article list (news feed or one category): first page cached for offline use, further
 * pages of 20 by infinite scroll. Also used for category lists from the app menu.
 */
export function createFeed(categoryId?: number) {
  const cacheKey = categoryId ? `articles:cat:${categoryId}` : 'articles:feed';
  const items = shallowRef<ArticleSummary[]>([]);
  const nextOffset = ref(0);
  const hasMore = ref(true);
  const loading = ref(false);
  const loadingMore = ref(false);
  const error = shallowRef<ApiError | null>(null);
  const moreError = shallowRef<ApiError | null>(null);
  const stale = ref(false);
  const updatedAt = ref<number | null>(null);
  /** A request finished at least once (no "empty" state before that). */
  const settled = ref(false);
  let cacheTried = false;
  let generation = 0;

  function applyFirstPage(page: Page<ArticleSummary>): void {
    items.value = mergeById([], page.items);
    nextOffset.value = page.items.length;
    hasMore.value = page.hasMore;
  }

  /** Loads (or reloads, pull to refresh) from page 1. */
  async function refresh(): Promise<void> {
    const run = ++generation;
    loading.value = true;
    if (!cacheTried) {
      cacheTried = true;
      const cached = await readCache<Page<ArticleSummary>>(cacheKey);
      if (cached && !items.value.length) {
        applyFirstPage(cached.data);
        updatedAt.value = cached.savedAt;
      }
    }
    try {
      const page = await fetchArticles(0, categoryId);
      if (run !== generation) return;
      applyFirstPage(page);
      error.value = null;
      moreError.value = null;
      stale.value = false;
      updatedAt.value = await writeCache(cacheKey, page);
    } catch (e) {
      if (run !== generation) return;
      error.value = e instanceof ApiError ? e : new ApiError('parse');
      stale.value = items.value.length > 0;
    } finally {
      if (run === generation) {
        loading.value = false;
        settled.value = true;
      }
    }
  }

  /** Next 20 older articles; on failure no retry loop, the view shows "Ältere Beiträge laden". */
  async function loadMore(): Promise<void> {
    if (loadingMore.value || !hasMore.value || loading.value) return;
    const run = generation;
    loadingMore.value = true;
    moreError.value = null;
    try {
      const page = await fetchArticles(nextOffset.value, categoryId);
      if (run !== generation) return;
      items.value = mergeById(items.value, page.items);
      nextOffset.value += page.items.length;
      hasMore.value = page.hasMore && page.items.length > 0;
    } catch (e) {
      if (run === generation) moreError.value = e instanceof ApiError ? e : new ApiError('parse');
    } finally {
      loadingMore.value = false;
    }
  }

  return {
    items,
    hasMore,
    loading,
    loadingMore,
    error,
    moreError,
    stale,
    updatedAt,
    isEmpty: computed(() => settled.value && !loading.value && !error.value && items.value.length === 0),
    refresh,
    loadMore,
  };
}

export const useNewsStore = defineStore('news', () => {
  const feed = createFeed();
  const weekend = useResource<MatchWeekend>(
    (signal) => fetchWeekend(signal),
    { cacheKey: 'matches:weekend' },
    (w) => !w.matches.length,
  );

  async function refresh(): Promise<void> {
    await Promise.all([feed.refresh(), weekend.load()]);
  }

  return { feed, weekend, refresh };
});

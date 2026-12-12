import { computed, ref, shallowRef, type Ref } from 'vue';
import { ApiError } from '@/api/http';
import { readCache, writeCache } from './cache';

export interface ResourceOptions {
  /** Cache key; omit for data that must not be persisted (admin data). */
  cacheKey?: string;
}

export interface Resource<T> {
  data: Ref<T | null>;
  /** First load without any data to show (skeleton). */
  loading: Ref<boolean>;
  /** A request is running (also while cached data is shown). */
  refreshing: Ref<boolean>;
  error: Ref<ApiError | null>;
  /** Data comes from the cache because the last request failed. */
  stale: Ref<boolean>;
  /** When the shown data was loaded (epoch ms). */
  updatedAt: Ref<number | null>;
  isEmpty: Ref<boolean>;
  load: () => Promise<void>;
  /** Drops the data in memory (admin data after logout). */
  clear: () => void;
}

const asApiError = (e: unknown): ApiError => (e instanceof ApiError ? e : new ApiError('parse'));

/**
 * Load + cache + refresh for one public resource (stale-while-revalidate):
 * cached data is shown at once, the network refreshes it; on failure the cached data stays with
 * `stale = true` (offline bar), without cache the view shows the error state.
 */
export function useResource<T>(
  fetcher: (signal: AbortSignal) => Promise<T>,
  options: ResourceOptions = {},
  isEmptyFn: (data: T) => boolean = (d) => Array.isArray(d) && d.length === 0,
): Resource<T> {
  const data = shallowRef<T | null>(null) as Ref<T | null>;
  const refreshing = ref(false);
  const error = shallowRef<ApiError | null>(null);
  const stale = ref(false);
  const updatedAt = ref<number | null>(null);
  let cacheTried = false;
  let controller: AbortController | null = null;

  async function load(): Promise<void> {
    if (!cacheTried && options.cacheKey) {
      cacheTried = true;
      const cached = await readCache<T>(options.cacheKey);
      if (cached && data.value === null) {
        data.value = cached.data;
        updatedAt.value = cached.savedAt;
      }
    }

    controller?.abort();
    const current = (controller = new AbortController());
    refreshing.value = true;
    try {
      const fresh = await fetcher(current.signal);
      if (current.signal.aborted) return;
      data.value = fresh;
      error.value = null;
      stale.value = false;
      updatedAt.value = options.cacheKey ? await writeCache(options.cacheKey, fresh) : Date.now();
    } catch (e) {
      if (current.signal.aborted) return;
      error.value = asApiError(e);
      stale.value = data.value !== null;
    } finally {
      if (controller === current) {
        refreshing.value = false;
        controller = null;
      }
    }
  }

  function clear(): void {
    controller?.abort();
    controller = null;
    data.value = null;
    error.value = null;
    stale.value = false;
    updatedAt.value = null;
    refreshing.value = false;
  }

  return {
    clear,
    data,
    loading: computed(() => data.value === null && error.value === null),
    refreshing,
    error,
    stale,
    updatedAt,
    isEmpty: computed(() => data.value !== null && isEmptyFn(data.value)),
    load,
  };
}

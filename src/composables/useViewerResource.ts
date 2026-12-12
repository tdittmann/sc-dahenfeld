import { computed, getCurrentScope, onScopeDispose, watch, type Ref } from 'vue';
import { useAuthStore } from '@/stores/auth';
import { useResource, type Resource } from './useResource';

type Headers = Record<string, string> | undefined;

/**
 * A public resource that shows more to admins (hidden players, birth date; spec §4.13.8.5):
 * logged out → normal cached resource; logged in → the request carries the app token and the
 * answer stays in memory only (never in the offline cache) and is dropped on logout (M-7).
 * Returns one Resource that follows the login state, so views need no admin special cases.
 */
export function useViewerResource<T>(
  fetcher: (signal: AbortSignal, headers: Headers) => Promise<T>,
  cacheKey: string,
  isEmptyFn?: (data: T) => boolean,
): Resource<T> {
  const auth = useAuthStore();
  const pub = useResource<T>((s) => fetcher(s, undefined), { cacheKey }, isEmptyFn);
  const admin = useResource<T>((s) => fetcher(s, auth.isAdmin ? auth.headers() : undefined), {}, isEmptyFn);
  const current = computed(() => (auth.isAdmin ? admin : pub));

  const stop = auth.onLogout(() => admin.clear());
  // Login state changed while the page is open: show the matching data.
  watch(
    () => auth.isAdmin,
    () => void current.value.load(),
  );
  if (getCurrentScope()) onScopeDispose(stop);

  const pick = <K extends keyof Resource<T>>(key: K) =>
    computed(() => (current.value[key] as Ref<unknown>).value) as unknown as Resource<T>[K];

  return {
    data: pick('data'),
    loading: pick('loading'),
    refreshing: pick('refreshing'),
    error: pick('error'),
    stale: pick('stale'),
    updatedAt: pick('updatedAt'),
    isEmpty: pick('isEmpty'),
    load: () => current.value.load(),
    clear: () => current.value.clear(),
  };
}

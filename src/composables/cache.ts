import { KEYS, getItem, removeItem, keys, setItem } from '@/native/storage';

/**
 * Cache of public GET responses (stale-while-revalidate). Entries carry the time they were
 * loaded, for the offline note "zuletzt aktualisiert …". Admin data never goes in here.
 */

export interface CacheEntry<T> {
  data: T;
  /** Epoch milliseconds. */
  savedAt: number;
}

/** Bump when a cached model changes shape: old entries are then ignored. */
const VERSION = 1;

const key = (name: string) => `${KEYS.cachePrefix}v${VERSION}:${name}`;

export async function readCache<T>(name: string): Promise<CacheEntry<T> | null> {
  try {
    return await getItem<CacheEntry<T>>(key(name));
  } catch {
    return null;
  }
}

export async function writeCache<T>(name: string, data: T): Promise<number> {
  const savedAt = Date.now();
  try {
    // Plain JSON copy: reactive proxies cannot be stored in IndexedDB.
    await setItem<CacheEntry<T>>(key(name), { data: JSON.parse(JSON.stringify(data)) as T, savedAt });
  } catch {
    // Storage full or unavailable: the app works without the cache.
  }
  return savedAt;
}

/** Removes cache entries of older cache versions. */
export async function pruneCache(): Promise<void> {
  const current = `${KEYS.cachePrefix}v${VERSION}:`;
  for (const k of await keys()) {
    if (k.startsWith(KEYS.cachePrefix) && !k.startsWith(current)) await removeItem(k);
  }
}

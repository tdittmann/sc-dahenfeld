import { Storage } from '@ionic/storage';

/**
 * Local key-value storage (@ionic/storage, default database "_ionicstorage" / "_ionickv").
 *
 * The Angular app (6.x) used the same default database, and the WebView origin is unchanged, so
 * its keys are still here after the store update (spec §4.13.8.2):
 * - `darkMode` (boolean): kept, read once to seed the theme setting;
 * - `pushToken` (string): sent once as `legacyToken` for the device migration, then deleted;
 * - `devMode` (boolean): ignored and deleted (admin access now needs a login).
 *
 * Never store the device secret or the admin token here: see secureStorage.ts.
 */

export const LEGACY_KEYS = { pushToken: 'pushToken', darkMode: 'darkMode', devMode: 'devMode' } as const;

export const KEYS = {
  installId: 'scd.installId',
  theme: 'scd.theme',
  favourites: 'scd.favourites',
  openGroups: 'scd.menu.openGroups',
  legacyMigrated: 'scd.legacyMigrated',
  /** Latest version for which "Später" was tapped. */
  updateDismissed: 'scd.update.dismissed',
  cachePrefix: 'scd.cache:',
} as const;

let ready: Promise<Storage> | null = null;

function store(): Promise<Storage> {
  ready ??= new Storage().create();
  return ready;
}

export async function getItem<T>(key: string): Promise<T | null> {
  const value = (await (await store()).get(key)) as T | undefined | null;
  return value ?? null;
}

export async function setItem<T>(key: string, value: T): Promise<void> {
  await (await store()).set(key, value);
}

export async function removeItem(key: string): Promise<void> {
  await (await store()).remove(key);
}

export async function keys(): Promise<string[]> {
  return (await store()).keys();
}

/** Test helper: empties the store (tests use fake-indexeddb). */
export async function clearStorageForTests(): Promise<void> {
  await (await store()).clear();
}

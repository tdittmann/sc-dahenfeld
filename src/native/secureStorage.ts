import { SecureStorage } from '@capgo/capacitor-secure-storage';

/**
 * Secrets in the platform keychain (iOS) / keystore (Android): the device secret and, later,
 * the admin app token. Never in IndexedDB/localStorage, never logged.
 * (On the web dev server the plugin falls back to localStorage: development only.)
 */

export const SECRET_KEYS = { deviceSecret: 'deviceSecret', adminToken: 'adminToken' } as const;
type SecretKey = (typeof SECRET_KEYS)[keyof typeof SECRET_KEYS];

/** Passed on every call (iOS: `kSecAttrService`), so no plugin-wide state is needed. */
const PREFIX = 'scd_';

export async function getSecret(key: SecretKey): Promise<string | null> {
  const { value } = await SecureStorage.get({ key, prefix: PREFIX });
  return typeof value === 'string' && value !== '' ? value : null;
}

export async function setSecret(key: SecretKey, value: string): Promise<void> {
  await SecureStorage.set({
    key,
    value,
    prefix: PREFIX,
    // Not synced via iCloud; available after first unlock (push handling in the background).
    sync: false,
    accessibility: 'afterFirstUnlockThisDeviceOnly',
  });
}

export async function removeSecret(key: SecretKey): Promise<void> {
  await SecureStorage.remove({ key, prefix: PREFIX });
}

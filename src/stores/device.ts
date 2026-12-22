import { defineStore } from 'pinia';
import { ref, shallowRef } from 'vue';
import { registerDevice, updateDevice } from '@/api/devices';
import { ApiError } from '@/api/http';
import type { Device, DeviceSettings } from '@/models/device';
import { appVersion, platform } from '@/native/platform';
import { SECRET_KEYS, getSecret, removeSecret, setSecret } from '@/native/secureStorage';
import { KEYS, LEGACY_KEYS, getItem, removeItem, setItem } from '@/native/storage';

function newInstallId(): string {
  return crypto.randomUUID();
}

/**
 * This device on the server (spec §4.13.8.4): registered on every start with install id,
 * platform, push token and app version. The first registration returns the device secret
 * (keychain/keystore). The 6.x push token is sent once as `legacyToken`, so the server moves the
 * device from `#__tdwapp` (name + birthday opt-in kept) and it never gets a push twice.
 */
export const useDeviceStore = defineStore('device', () => {
  const device = shallowRef<Device | null>(null);
  const pushToken = ref<string | null>(null);
  const error = shallowRef<ApiError | null>(null);
  let installId: string | null = null;
  let running: Promise<void> | null = null;

  async function ensureInstallId(): Promise<string> {
    installId ??= await getItem<string>(KEYS.installId);
    if (!installId) {
      installId = newInstallId();
      await setItem(KEYS.installId, installId);
    }
    return installId;
  }

  async function doRegister(retried = false): Promise<void> {
    // Dev mode of 6.x is gone: admin access needs a login now.
    await removeItem(LEGACY_KEYS.devMode);

    const id = await ensureInstallId();
    const secret = await getSecret(SECRET_KEYS.deviceSecret);
    const migrated = (await getItem<boolean>(KEYS.legacyMigrated)) === true;
    const legacyToken = migrated ? null : await getItem<string>(LEGACY_KEYS.pushToken);

    try {
      const result = await registerDevice(
        {
          installId: id,
          platform: platform(),
          appVersion: await appVersion(),
          pushToken: pushToken.value,
          legacyToken,
        },
        secret,
      );
      if (result.secret) await setSecret(SECRET_KEYS.deviceSecret, result.secret);
      device.value = result.device;
      error.value = null;
      if (!migrated) {
        // The legacy token is used exactly once (the server migrated or did not know it).
        await setItem(KEYS.legacyMigrated, true);
        await removeItem(LEGACY_KEYS.pushToken);
      }
    } catch (e) {
      const err = e instanceof ApiError ? e : new ApiError('parse');
      if (err.isUnauthorized && err.code === 'invalid_secret' && !retried) {
        // The secret is lost (e.g. restored backup): start over as a new device.
        await removeSecret(SECRET_KEYS.deviceSecret);
        installId = newInstallId();
        await setItem(KEYS.installId, installId);
        return doRegister(true);
      }
      // Offline / server error: try again on the next start or token change.
      error.value = err;
    }
  }

  /** Registers (or updates) the device; concurrent calls share one request. */
  function register(): Promise<void> {
    running ??= doRegister().finally(() => (running = null));
    return running;
  }

  /** New push token from the OS: send it with the next registration. */
  async function setPushToken(token: string): Promise<void> {
    if (token === pushToken.value) return;
    pushToken.value = token;
    await running;
    await register();
  }

  /**
   * Saves name / push switches on the server (spec §4.13.8.4 c). Registers first when the start
   * registration failed. Throws ApiError; the caller rolls back its optimistic state.
   */
  async function saveSettings(changes: DeviceSettings): Promise<Device> {
    if (!device.value) await register();
    const secret = await getSecret(SECRET_KEYS.deviceSecret);
    if (!device.value || !installId || !secret) throw error.value ?? new ApiError('offline');
    const updated = await updateDevice(installId, secret, changes);
    device.value = updated;
    return updated;
  }

  return { device, pushToken, error, register, setPushToken, saveSettings };
});

import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import * as secure from '@/native/secureStorage';
import { KEYS, LEGACY_KEYS, getItem, clearStorageForTests, setItem } from '@/native/storage';
import { useDeviceStore } from '@/stores/device';
import { API } from '../mocks/fixtures';
import { http, HttpResponse, server } from '../mocks/server';

type Body = Record<string, unknown>;
const keychain = (secure as unknown as { __keychain: Map<string, string> }).__keychain;

function deviceDoc(installId: string, meta: Record<string, unknown> = {}) {
  return {
    data: {
      type: 'devices',
      id: installId,
      attributes: {
        platform: 'android',
        hasPushToken: false,
        name: '',
        pushArticles: true,
        pushMatchday: true,
        pushBirthdays: false,
        appVersion: '7.0.0',
      },
    },
    meta,
  };
}

describe('device registration (spec §4.13.8.4)', () => {
  const bodies: Body[] = [];
  const secrets: (string | null)[] = [];

  beforeEach(async () => {
    await clearStorageForTests();
    setActivePinia(createPinia());
    bodies.length = 0;
    secrets.length = 0;
    server.use(
      http.post(`${API}scdapp/devices`, async ({ request }) => {
        const body = (await request.json()) as Body;
        bodies.push(body);
        secrets.push(request.headers.get('X-Device-Secret'));
        const first = !request.headers.get('X-Device-Secret');
        return HttpResponse.json(
          deviceDoc(String(body.installId), first ? { secret: 's3cret', migrated: !!body.legacyToken } : {}),
          {
            status: first ? 201 : 200,
          },
        );
      }),
    );
  });

  it('migrates the 6.x device once: legacy token sent once, devMode deleted, darkMode kept', async () => {
    await setItem(LEGACY_KEYS.pushToken, 'old-token');
    await setItem(LEGACY_KEYS.devMode, true);
    await setItem(LEGACY_KEYS.darkMode, true);

    const store = useDeviceStore();
    await store.register();
    await store.register();

    expect(bodies[0]!.legacyToken).toBe('old-token');
    expect(bodies[1]!.legacyToken).toBeUndefined();
    expect(bodies[0]!.installId).toMatch(/^[0-9a-f-]{36}$/);
    expect(bodies[1]!.installId).toBe(bodies[0]!.installId);
    expect(secrets).toEqual([null, 's3cret']);
    expect(keychain.get('deviceSecret')).toBe('s3cret');
    expect(await getItem(LEGACY_KEYS.pushToken)).toBeNull();
    expect(await getItem(LEGACY_KEYS.devMode)).toBeNull();
    expect(await getItem(LEGACY_KEYS.darkMode)).toBe(true);
    expect(await getItem(KEYS.legacyMigrated)).toBe(true);
  });

  it('keeps the legacy token for the next start when the registration fails', async () => {
    await setItem(LEGACY_KEYS.pushToken, 'old-token');
    server.use(http.post(`${API}scdapp/devices`, () => HttpResponse.error(), { once: true }));
    const store = useDeviceStore();
    await store.register();
    expect(store.error?.kind).toBe('offline');
    expect(await getItem(LEGACY_KEYS.pushToken)).toBe('old-token');
  });

  it('registers as a new device when the secret was lost', async () => {
    await setItem(KEYS.installId, '11111111-1111-4111-8111-111111111111');
    keychain.set('deviceSecret', 'wrong');
    server.use(
      http.post(
        `${API}scdapp/devices`,
        () => HttpResponse.json({ errors: [{ status: '401', code: 'invalid_secret', title: 'x' }] }, { status: 401 }),
        { once: true },
      ),
    );
    const store = useDeviceStore();
    await store.register();
    expect(store.device?.id).toBeTruthy();
    expect(store.device?.id).not.toBe('11111111-1111-4111-8111-111111111111');
    expect(keychain.get('deviceSecret')).toBe('s3cret');
  });

  it('sends a new push token with the next registration', async () => {
    const store = useDeviceStore();
    await store.register();
    await store.setPushToken('fcm-token');
    expect(bodies.at(-1)!.pushToken).toBe('fcm-token');
  });

  it('saves the push switches with the device secret', async () => {
    let patch: { body: Body; secret: string | null } | null = null;
    server.use(
      http.patch(`${API}scdapp/devices/:id`, async ({ request, params }) => {
        patch = { body: (await request.json()) as Body, secret: request.headers.get('X-Device-Secret') };
        const doc = deviceDoc(String(params.id));
        return HttpResponse.json({
          ...doc,
          data: { ...doc.data, attributes: { ...doc.data.attributes, pushBirthdays: true } },
        });
      }),
    );
    const store = useDeviceStore();
    await store.register();
    const updated = await store.saveSettings({ pushBirthdays: true });
    expect(patch).toEqual({ body: { pushBirthdays: true }, secret: 's3cret' });
    expect(updated.pushBirthdays).toBe(true);
    expect(store.device?.pushBirthdays).toBe(true);
  });

  it('registers first when the start registration failed, and throws when still offline', async () => {
    server.use(http.post(`${API}scdapp/devices`, () => HttpResponse.error()));
    const store = useDeviceStore();
    await store.register();
    await expect(store.saveSettings({ name: 'Anna' })).rejects.toMatchObject({ kind: 'offline' });
  });
});

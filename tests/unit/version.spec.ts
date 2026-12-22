import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchVersions } from '@/api/version';
import { checkVersion } from '@/composables/useVersionCheck';
import { KEYS, clearStorageForTests, getItem } from '@/native/storage';
import { compareVersions, updateNeed } from '@/utils/version';
import { API } from '../mocks/fixtures';
import { http, HttpResponse, server } from '../mocks/server';

const native = vi.hoisted(() => ({ version: '7.0.0', open: vi.fn() }));
const alerts = vi.hoisted(() => ({ create: vi.fn() }));
vi.mock('@/native/platform', () => ({
  isNative: () => true,
  platform: () => 'ios',
  appVersion: async () => native.version,
  openInBrowser: native.open,
  onResume: async () => () => undefined,
}));
vi.mock('@ionic/vue', () => ({ alertController: alerts }));

const versions = (latest: string, minimum: string | null) =>
  http.get(`${API}scdapp/version`, () =>
    HttpResponse.json({
      data: [
        { type: 'versions', id: 'ios', attributes: { latest, minimum, url: 'https://apps.apple.com/app/id1' } },
        { type: 'versions', id: 'android', attributes: { latest: '9.0.0', minimum: '9.0.0', url: null } },
      ],
    }),
  );

type Button = { text: string; handler?: () => unknown };
let shown: { buttons: Button[]; message: string } | null;

describe('version check', () => {
  beforeEach(async () => {
    await clearStorageForTests();
    shown = null;
    native.open.mockReset();
    alerts.create.mockReset().mockImplementation(async (opts: { buttons: Button[]; message: string }) => {
      shown = opts;
      return { present: async () => undefined, onDidDismiss: () => Promise.resolve() };
    });
  });

  it('compares versions numerically', () => {
    expect(compareVersions('7.0.10', '7.0.9')).toBeGreaterThan(0);
    expect(compareVersions('7.1', '7.1.0')).toBe(0);
    expect(updateNeed('7.0.0', '7.1.0', null)).toBe('optional');
    expect(updateNeed('7.0.0', '7.1.0', '7.0.1')).toBe('required');
    expect(updateNeed('7.1.0', '7.1.0', '7.0.0')).toBe('none');
  });

  it('reads the versions per platform', async () => {
    server.use(versions('7.1.0', null));
    expect((await fetchVersions())[0]).toEqual({
      platform: 'ios',
      latest: '7.1.0',
      minimum: null,
      url: 'https://apps.apple.com/app/id1',
    });
  });

  it('offers a newer version with Später, once per version', async () => {
    server.use(versions('7.1.0', '6.0.0'));
    await checkVersion();
    expect(shown!.buttons.map((b) => b.text)).toEqual(['Später', 'Jetzt aktualisieren']);
    shown!.buttons[0]!.handler!();
    await vi.waitFor(async () => expect(await getItem(KEYS.updateDismissed)).toBe('7.1.0'));
    shown = null;
    await checkVersion();
    expect(shown).toBeNull();
  });

  it('blocks below the minimum: no Später, the dialog stays after opening the store', async () => {
    server.use(versions('7.2.0', '7.1.0'));
    await checkVersion();
    expect(shown!.buttons.map((b) => b.text)).toEqual(['Jetzt aktualisieren']);
    expect(shown!.message).toContain('nicht mehr unterstützt');
    expect(shown!.buttons[0]!.handler!()).toBe(false);
    expect(native.open).toHaveBeenCalledWith('https://apps.apple.com/app/id1');
  });

  it('shows nothing when up to date or offline', async () => {
    server.use(versions('7.0.0', null));
    await checkVersion();
    server.use(http.get(`${API}scdapp/version`, () => HttpResponse.error()));
    await checkVersion();
    expect(alerts.create).not.toHaveBeenCalled();
  });
});

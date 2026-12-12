import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readCache } from '@/composables/cache';
import { useViewerResource } from '@/composables/useViewerResource';
import * as secure from '@/native/secureStorage';
import { clearStorageForTests } from '@/native/storage';
import { useAuthStore } from '@/stores/auth';
import { API } from '../mocks/fixtures';
import { http, HttpResponse, server } from '../mocks/server';

const keychain = (secure as unknown as { __keychain: Map<string, string> }).__keychain;

describe('useViewerResource', () => {
  beforeEach(async () => {
    await clearStorageForTests();
    setActivePinia(createPinia());
  });

  it('caches public data, keeps admin data in memory only and drops it on logout', async () => {
    const fetcher = vi.fn(async (_s: AbortSignal, headers?: Record<string, string>) =>
      headers ? 'with hidden' : 'public',
    );
    const r = useViewerResource<string>(fetcher, 'person:7');

    await r.load();
    expect(r.data.value).toBe('public');
    expect((await readCache<string>('person:7'))?.data).toBe('public');

    // Log in (offline session check keeps the token).
    keychain.set('adminToken', 'tok');
    server.use(http.get(`${API}scdapp/auth/session`, () => HttpResponse.error()));
    const auth = useAuthStore();
    await auth.init();
    await vi.waitFor(() => expect(r.data.value).toBe('with hidden'));
    expect(fetcher).toHaveBeenLastCalledWith(expect.anything(), { Authorization: 'Bearer tok' });
    expect((await readCache<string>('person:7'))?.data).toBe('public');

    server.use(http.post(`${API}scdapp/auth/logout`, () => new HttpResponse(null, { status: 204 })));
    await auth.logout();
    await vi.waitFor(() => expect(r.data.value).toBe('public'));
    expect(fetcher).toHaveBeenLastCalledWith(expect.anything(), undefined);
  });
});

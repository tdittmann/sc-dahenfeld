import 'fake-indexeddb/auto';
import { afterAll, afterEach, beforeAll, vi } from 'vitest';
import { server } from './mocks/server';

// Secure storage: in-memory keychain for tests.
const keychain = new Map<string, string>();
vi.mock('@/native/secureStorage', () => ({
  SECRET_KEYS: { deviceSecret: 'deviceSecret', adminToken: 'adminToken' },
  getSecret: vi.fn(async (k: string) => keychain.get(k) ?? null),
  setSecret: vi.fn(async (k: string, v: string) => void keychain.set(k, v)),
  removeSecret: vi.fn(async (k: string) => void keychain.delete(k)),
  __keychain: keychain,
}));

if (typeof window !== 'undefined' && !window.matchMedia) {
  Object.defineProperty(window, 'matchMedia', {
    value: (query: string) => ({
      matches: false,
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }),
  });
}

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
  server.resetHandlers();
  keychain.clear();
});
afterAll(() => server.close());

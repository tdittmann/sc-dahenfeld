import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { ApiError } from '@/api/http';
import * as secure from '@/native/secureStorage';
import { useAuthStore } from '@/stores/auth';
import { loginErrorText } from '@/utils/loginError';
import { API } from '../mocks/fixtures';
import { http, HttpResponse, server } from '../mocks/server';

const keychain = (secure as unknown as { __keychain: Map<string, string> }).__keychain;
const tokenDoc = {
  data: {
    type: 'auth',
    id: 'session',
    attributes: { token: 'tok-1', expires: '2027-06-10T10:00:00+00:00', user: { name: 'Max Mustermann' } },
  },
};
const error = (status: number, code: string, headers: Record<string, string> = {}) =>
  HttpResponse.json({ errors: [{ status: String(status), code, title: 'x' }] }, { status, headers });

describe('auth store', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('logs in without MFA and keeps the token only in the keychain', async () => {
    let body: unknown;
    server.use(
      http.post(`${API}scdapp/auth/login`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(tokenDoc);
      }),
    );
    const auth = useAuthStore();
    expect(await auth.login('mmustermann', 'geheim', 'install-1')).toBeNull();
    expect(body).toEqual({ username: 'mmustermann', password: 'geheim', installId: 'install-1' });
    expect(auth.isAdmin).toBe(true);
    expect(auth.userName).toBe('Max Mustermann');
    expect(keychain.get('adminToken')).toBe('tok-1');
    expect(JSON.stringify(auth.$state)).not.toContain('tok-1');
    expect(auth.headers()).toEqual({ Authorization: 'Bearer tok-1' });
  });

  it('asks for the code when the account has two-factor login', async () => {
    let mfaBody: unknown;
    server.use(
      http.post(`${API}scdapp/auth/login`, () =>
        HttpResponse.json({ data: { type: 'auth', id: 'mfa', attributes: { mfa: true, challenge: 'ch-1' } } }),
      ),
      http.post(`${API}scdapp/auth/mfa`, async ({ request }) => {
        mfaBody = await request.json();
        return HttpResponse.json(tokenDoc);
      }),
    );
    const auth = useAuthStore();
    expect(await auth.login('u', 'p', 'i')).toBe('ch-1');
    expect(auth.isAdmin).toBe(false);
    await auth.confirmCode('ch-1', '123456');
    expect(mfaBody).toEqual({ challenge: 'ch-1', code: '123456' });
    expect(auth.isAdmin).toBe(true);
  });

  it('drops a revoked token on start', async () => {
    keychain.set('adminToken', 'old');
    server.use(http.get(`${API}scdapp/auth/session`, () => error(401, 'unauthorized')));
    const auth = useAuthStore();
    await auth.init();
    expect(auth.isAdmin).toBe(false);
    expect(keychain.has('adminToken')).toBe(false);
  });

  it('keeps the session offline and restores the user from a valid token', async () => {
    keychain.set('adminToken', 'tok-2');
    server.use(
      http.get(`${API}scdapp/auth/session`, ({ request }) => {
        expect(request.headers.get('Authorization')).toBe('Bearer tok-2');
        return HttpResponse.json({
          data: {
            type: 'auth',
            id: 'session',
            attributes: { user: { name: 'Max' }, expires: '2027-06-10T00:00:00Z', admin: true },
          },
        });
      }),
    );
    const auth = useAuthStore();
    await auth.init();
    expect(auth.userName).toBe('Max');

    setActivePinia(createPinia());
    server.use(http.get(`${API}scdapp/auth/session`, () => HttpResponse.error()));
    const offline = useAuthStore();
    await offline.init();
    expect(offline.isAdmin).toBe(true);
  });

  it('logout revokes the token, clears admin data and the keychain', async () => {
    let revoked = '';
    server.use(
      http.post(`${API}scdapp/auth/login`, () => HttpResponse.json(tokenDoc)),
      http.post(`${API}scdapp/auth/logout`, ({ request }) => {
        revoked = request.headers.get('Authorization') ?? '';
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const auth = useAuthStore();
    await auth.login('u', 'p', 'i');
    let cleared = false;
    auth.onLogout(() => (cleared = true));
    await auth.logout();
    expect(revoked).toBe('Bearer tok-1');
    expect(cleared).toBe(true);
    expect(auth.isAdmin).toBe(false);
    expect(keychain.has('adminToken')).toBe(false);
    expect(() => auth.headers()).toThrow(ApiError);
  });
});

describe('login error texts', () => {
  it('maps the server codes', () => {
    expect(loginErrorText(new ApiError('http4xx', 401, 'invalid_credentials'))).toBe(
      'Benutzername oder Passwort falsch.',
    );
    expect(loginErrorText(new ApiError('http4xx', 403, 'forbidden'))).toContain('Keine Berechtigung');
    expect(loginErrorText(new ApiError('http4xx', 429, 'rate_limited', 840))).toBe(
      'Zu viele Fehlversuche. Bitte in 14 Minuten erneut versuchen.',
    );
    expect(loginErrorText(new ApiError('offline'))).toBe('Keine Internetverbindung.');
    expect(loginErrorText(new Error('x'))).toContain('nicht geklappt');
  });
});

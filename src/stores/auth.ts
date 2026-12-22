import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import { bearer, confirmMfa, fetchSession, login as apiLogin, logout as apiLogout, type LoginResult } from '@/api/auth';
import { ApiError } from '@/api/http';
import { SECRET_KEYS, getSecret, removeSecret, setSecret } from '@/native/secureStorage';

/**
 * Admin session (spec §4.13.8.5): the app token lives only in the keychain/keystore and in memory;
 * user name and expiry only in memory. Admin data registers a cleaner and is dropped on logout
 * (M-7: nothing of it stays on the device).
 */
export const useAuthStore = defineStore('auth', () => {
  const token = ref<string | null>(null);
  const userName = ref('');
  const expires = ref('');
  /** False until the keychain was read (no admin flicker in the menu). */
  const ready = ref(false);
  const isAdmin = computed(() => !!token.value);
  const cleaners = new Set<() => void>();
  let initRun: Promise<void> | null = null;

  /** Reads the token and checks it once per start; offline keeps the session (data needs network anyway). */
  function init(): Promise<void> {
    initRun ??= (async () => {
      try {
        token.value = await getSecret(SECRET_KEYS.adminToken);
        if (!token.value) return;
        try {
          const s = await fetchSession(token.value);
          if (!s.admin) await clearLocal();
          else {
            userName.value = s.userName;
            expires.value = s.expires;
          }
        } catch (e) {
          if (e instanceof ApiError && e.isUnauthorized) await clearLocal();
        }
      } finally {
        ready.value = true;
      }
    })();
    return initRun;
  }

  /** Stores the token of a finished login; returns the MFA challenge when a code is needed. */
  async function apply(result: LoginResult): Promise<string | null> {
    if (result.kind === 'mfa') return result.challenge;
    await setSecret(SECRET_KEYS.adminToken, result.token);
    token.value = result.token;
    userName.value = result.userName;
    expires.value = result.expires;
    return null;
  }

  async function login(username: string, password: string, installId: string): Promise<string | null> {
    return apply(await apiLogin(username, password, installId));
  }

  async function confirmCode(challenge: string, code: string): Promise<void> {
    await apply(await confirmMfa(challenge, code));
  }

  async function clearLocal(): Promise<void> {
    token.value = null;
    userName.value = '';
    expires.value = '';
    cleaners.forEach((clean) => clean());
    await removeSecret(SECRET_KEYS.adminToken);
  }

  /** Revokes the token on the server (best effort) and deletes everything admin on the device. */
  async function logout(): Promise<void> {
    const t = token.value;
    await clearLocal();
    if (t) await apiLogout(t).catch(() => undefined);
  }

  /** Authorization header for admin requests (throws 401 when logged out). */
  function headers(): Record<string, string> {
    if (!token.value) throw new ApiError('http4xx', 401, 'unauthorized');
    return bearer(token.value);
  }

  /** Called by admin requests: a 401 means the session was revoked or expired. */
  async function handleError(e: unknown): Promise<void> {
    if (e instanceof ApiError && e.isUnauthorized) await clearLocal();
  }

  function onLogout(clean: () => void): () => void {
    cleaners.add(clean);
    return () => cleaners.delete(clean);
  }

  // The token itself is not part of the store state (no devtools, no serialisation).
  return { userName, expires, ready, isAdmin, init, login, confirmCode, logout, headers, handleError, onLogout };
});

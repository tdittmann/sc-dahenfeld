import { request } from './http';
import { bool, obj, one, str, type JsonApiDocument } from './jsonapi';

/**
 * Admin login (spec §4.13.8.5, M-6): own Joomla account (+ TOTP step), device-bound app token,
 * 180 days. The token is sent as `Authorization: Bearer …` and never logged.
 */
export type LoginResult =
  { kind: 'token'; token: string; expires: string; userName: string } | { kind: 'mfa'; challenge: string };

export interface Session {
  userName: string;
  expires: string;
  admin: boolean;
}

export const bearer = (token: string): Record<string, string> => ({ Authorization: `Bearer ${token}` });

function toResult(a: Record<string, unknown>): LoginResult {
  if (bool(a.mfa)) return { kind: 'mfa', challenge: str(a.challenge) };
  return { kind: 'token', token: str(a.token), expires: str(a.expires), userName: str(obj(a.user).name) };
}

export async function login(username: string, password: string, installId: string): Promise<LoginResult> {
  const { data } = await request<JsonApiDocument>('scdapp/auth/login', {
    method: 'POST',
    body: { username, password, installId },
  });
  return toResult(one(data));
}

export async function confirmMfa(challenge: string, code: string): Promise<LoginResult> {
  const { data } = await request<JsonApiDocument>('scdapp/auth/mfa', { method: 'POST', body: { challenge, code } });
  return toResult(one(data));
}

/** Revokes the token on the server (204). */
export async function logout(token: string): Promise<void> {
  await request('scdapp/auth/logout', { method: 'POST', headers: bearer(token) });
}

export async function fetchSession(token: string, signal?: AbortSignal): Promise<Session> {
  const { data } = await request<JsonApiDocument>('scdapp/auth/session', { headers: bearer(token), signal });
  const s = one(data);
  return { userName: str(obj(s.user).name), expires: str(s.expires), admin: bool(s.admin) };
}

import { ApiError } from '@/api/http';
import { de } from '@/i18n/de';

/** Message for a failed login / code step (codes from AuthController). */
export function loginErrorText(e: unknown): string {
  const t = de.login.errors;
  if (!(e instanceof ApiError)) return t.generic;
  if (e.kind === 'offline' || e.kind === 'timeout') return t.offline;
  if (e.isRateLimited) return t.locked(Math.max(1, Math.ceil((e.retryAfter ?? 900) / 60)));
  switch (e.code) {
    case 'invalid_credentials':
      return t.invalidCredentials;
    case 'forbidden':
      return t.forbidden;
    case 'account_blocked':
      return t.blocked;
    case 'mfa_unsupported':
      return t.mfaUnsupported;
    case 'invalid_code':
      return t.invalidCode;
    case 'mfa_expired':
      return t.mfaExpired;
    case 'invalid_request':
      return t.device;
    default:
      return t.generic;
  }
}

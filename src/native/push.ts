import { PushNotifications, type ActionPerformed, type Token } from '@capacitor/push-notifications';
import { isNative } from './platform';

/**
 * Push notifications (APNs on iOS, FCM on Android) via @capacitor/push-notifications.
 * Payload of a push tap (spec §4.13.8.7 a): `{type: "article", id}` or `{type: "matchday", ids}`.
 */

export type PushTarget = { type: 'article'; id: number } | { type: 'matchday'; ids: number[]; date?: string };

/** Reads the push payload; returns null for unknown or broken payloads. */
export function parsePushData(data: unknown): PushTarget | null {
  if (!data || typeof data !== 'object') return null;
  const d = data as Record<string, unknown>;
  if (d.type === 'article') {
    const id = Number(d.id);
    return Number.isInteger(id) && id > 0 ? { type: 'article', id } : null;
  }
  if (d.type === 'matchday') {
    // FCM data values are strings: ids may arrive as "12,13" or as a JSON array string.
    let raw: unknown = d.ids;
    if (typeof raw === 'string') {
      try {
        raw = raw.trim().startsWith('[') ? JSON.parse(raw) : raw.split(',');
      } catch {
        return null;
      }
    }
    const ids = (Array.isArray(raw) ? raw : [raw]).map(Number).filter((n) => Number.isInteger(n) && n > 0);
    if (!ids.length) return null;
    return typeof d.date === 'string' ? { type: 'matchday', ids, date: d.date } : { type: 'matchday', ids };
  }
  return null;
}

export interface PushHandlers {
  onToken: (token: string) => void;
  onTap: (target: PushTarget) => void;
}

let listening = false;

/**
 * Registers the listeners once, as early as possible: a tap that cold-starts the app is
 * delivered to `pushNotificationActionPerformed` as soon as the listener exists.
 */
export async function listen(handlers: PushHandlers): Promise<void> {
  if (!isNative() || listening) return;
  listening = true;
  await PushNotifications.addListener('registration', (t: Token) => handlers.onToken(t.value));
  await PushNotifications.addListener('registrationError', () => {
    // No token: the device stays registered without push. Nothing personal to log.
  });
  await PushNotifications.addListener('pushNotificationActionPerformed', (action: ActionPerformed) => {
    const target = parsePushData(action.notification.data);
    if (target) handlers.onTap(target);
  });
}

/** Current permission without asking. */
export async function permission(): Promise<'granted' | 'denied' | 'prompt'> {
  if (!isNative()) return 'denied';
  const { receive } = await PushNotifications.checkPermissions();
  return receive === 'granted' ? 'granted' : receive === 'denied' ? 'denied' : 'prompt';
}

/** Asks for permission (only after the first meaningful screen) and registers for a token. */
export async function requestAndRegister(): Promise<boolean> {
  if (!isNative()) return false;
  let state = await permission();
  if (state === 'prompt') {
    state = (await PushNotifications.requestPermissions()).receive === 'granted' ? 'granted' : 'denied';
  }
  if (state !== 'granted') return false;
  await PushNotifications.register();
  return true;
}

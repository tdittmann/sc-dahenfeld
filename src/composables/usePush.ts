import type { Router } from 'vue-router';
import { fetchMatch } from '@/api/matches';
import { clubDay } from '@/utils/dates';
import { listen, permission, requestAndRegister, type PushTarget } from '@/native/push';
import { useDeviceStore } from '@/stores/device';

/** Route for a push tap (spec §4.13.8.7 a). Several matches → their calendar day. */
export async function routeForPush(target: PushTarget): Promise<string> {
  if (target.type === 'article') return `/article/${target.id}`;
  if (target.ids.length === 1) return `/matches/${target.ids[0]}`;
  let date = target.date ?? '';
  if (!date) {
    try {
      const first = await fetchMatch(target.ids[0]!);
      date = first.date ? clubDay(first.date) : '';
    } catch {
      // Offline: open the calendar without a day.
    }
  }
  return date ? `/calendar?date=${date}` : '/calendar';
}

/**
 * Push setup: listeners first (a tap that cold-started the app must not be lost), token
 * registration at once if permission was already given (update from 6.x), the permission prompt
 * only later via `askPermission()` after the first meaningful screen.
 */
export async function initPush(router: Router): Promise<void> {
  const device = useDeviceStore();
  await listen({
    onToken: (token) => void device.setPushToken(token),
    onTap: (target) => {
      void (async () => {
        await router.isReady();
        await router.push(await routeForPush(target));
      })();
    },
  });
  if ((await permission()) === 'granted') {
    await requestAndRegister();
  }
}

let asked = false;

/** Asks for push permission once per app start, after content was shown. */
export async function askPermission(): Promise<void> {
  if (asked) return;
  asked = true;
  await requestAndRegister();
}

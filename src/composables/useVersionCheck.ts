import { alertController } from '@ionic/vue';
import { fetchVersions } from '@/api/version';
import { de } from '@/i18n/de';
import { appVersion, isNative, onResume, openInBrowser, platform } from '@/native/platform';
import { KEYS, getItem, setItem } from '@/native/storage';
import { updateNeed } from '@/utils/version';

let open = false;

/**
 * Update notice (spec §4.13.8.9, mockup update.html): a newer version → dialog with "Später"
 * (once per version); below the minimum → the same dialog without "Später", shown again on every
 * return to the app. Native builds only; a failed request shows nothing.
 */
export async function checkVersion(): Promise<void> {
  if (!isNative() || open) return;
  let info;
  try {
    info = (await fetchVersions()).find((v) => v.platform === platform());
  } catch {
    return;
  }
  if (!info) return;
  const need = updateNeed(await appVersion(), info.latest, info.minimum);
  if (need === 'none') return;
  if (need === 'optional' && (await getItem<string>(KEYS.updateDismissed)) === info.latest) return;

  const url = info.url;
  open = true;
  const alert = await alertController.create({
    cssClass: 'scd-alert',
    header: de.update.title,
    message: need === 'required' ? de.update.required(info.latest) : de.update.text(info.latest),
    backdropDismiss: false,
    buttons: [
      ...(need === 'optional'
        ? [{ text: de.update.later, role: 'cancel', handler: () => void setItem(KEYS.updateDismissed, info.latest) }]
        : []),
      {
        text: de.update.now,
        handler: () => {
          if (url) void openInBrowser(url);
          // Required: the dialog stays until the app is updated.
          return need === 'optional';
        },
      },
    ],
  });
  void alert.onDidDismiss().then(() => (open = false));
  await alert.present();
}

/** Checks after the start and on every return to the foreground. */
export async function initVersionCheck(): Promise<void> {
  await checkVersion();
  await onResume(() => void checkVersion());
}

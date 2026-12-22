import { App } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { Capacitor } from '@capacitor/core';
import type { Platform } from '@/models/device';

/** Thin wrappers so views and tests never import Capacitor plugins directly. */

export const isNative = (): boolean => Capacitor.isNativePlatform();

/** Device platform for the API; the web dev server counts as Android. */
export const platform = (): Platform => (Capacitor.getPlatform() === 'ios' ? 'ios' : 'android');

/** App version (versionName / MARKETING_VERSION); package version on the web. */
export async function appVersion(): Promise<string> {
  if (!isNative()) return __APP_VERSION__;
  return (await App.getInfo()).version;
}

/** Opens a URL in the in-app browser (SFSafariViewController / Custom Tabs). */
export async function openInBrowser(url: string): Promise<void> {
  if (!/^https?:\/\//i.test(url)) {
    // mailto:, tel: … go to the system.
    window.open(url, '_system');
    return;
  }
  await Browser.open({ url, presentationStyle: 'popover' });
}

export async function exitApp(): Promise<void> {
  if (isNative()) await App.exitApp();
}

/** Called when the app returns to the foreground (e.g. back from the system settings). */
export async function onResume(callback: () => void): Promise<() => void> {
  if (!isNative()) return () => undefined;
  const handle = await App.addListener('resume', callback);
  return () => void handle.remove();
}

/**
 * System share sheet (title + website URL). Web: Web Share API when available, else false
 * (the caller hides the button where nothing can be shared).
 */
export async function share(title: string, url: string): Promise<boolean> {
  const { Share } = await import('@capacitor/share');
  if (!(await Share.canShare()).value) return false;
  try {
    await Share.share({ title, url, dialogTitle: title });
  } catch {
    // Cancelled by the user: nothing to do.
  }
  return true;
}

/** Copies text to the clipboard (Clipboard API in the WebView, legacy fallback). */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  }
}

import { EdgeToEdge } from '@capawesome/capacitor-android-edge-to-edge-support';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';
import { isNative, platform } from './platform';

/** Hides the native splash once the first screen is mounted; status bar follows the theme. */
export async function hideSplash(): Promise<void> {
  if (!isNative()) return;
  await SplashScreen.hide().catch(() => undefined);
}

/**
 * Status bar follows the theme. On Android the WebView sits below the bars (edge-to-edge plugin);
 * the area behind them is a native overlay that we paint in the app-bar surface colour, otherwise
 * the window background shows through (dark when the phone is in dark mode).
 */
export async function statusBarDark(dark: boolean): Promise<void> {
  if (!isNative()) return;
  await StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light }).catch(() => undefined);
  if (platform() !== 'android') return;
  const surface = getComputedStyle(document.documentElement).getPropertyValue('--color-surface').trim();
  await EdgeToEdge.setBackgroundColor({ color: surface || (dark ? '#121214' : '#ffffff') }).catch(() => undefined);
}

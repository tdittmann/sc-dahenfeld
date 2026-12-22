import { ref } from 'vue';
import { statusBarDark } from '@/native/splash';
import { KEYS, LEGACY_KEYS, getItem, setItem } from '@/native/storage';

export type ThemeSetting = 'light' | 'dark' | 'system';

const setting = ref<ThemeSetting>('light');
/** The theme setting is part of the admin area: without an admin session the app is always light. */
const unlocked = ref(false);
let media: MediaQueryList | null = null;

function apply(): void {
  const effective: ThemeSetting = unlocked.value ? setting.value : 'light';
  const dark = effective === 'dark' || (effective === 'system' && media?.matches === true);
  // Ionic's dark palette is switched with this class (dark.class.css); our tokens follow it.
  document.documentElement.classList.toggle('ion-palette-dark', dark);
  void statusBarDark(dark);
}

/**
 * Theme from the profile setting (Hell / Dunkel / System), default Hell. The setting is only
 * shown and applied with an admin session (decided 2026-12-20); everyone else gets Hell. On the
 * first start after the update from 6.x the old `darkMode` flag seeds the setting (true → Dunkel,
 * false → Hell); the flag itself stays.
 */
export async function initTheme(): Promise<void> {
  media = window.matchMedia?.('(prefers-color-scheme: dark)') ?? null;
  media?.addEventListener?.('change', apply);

  let stored = await getItem<ThemeSetting>(KEYS.theme);
  if (!stored) {
    const legacy = await getItem<boolean>(LEGACY_KEYS.darkMode);
    stored = legacy === true ? 'dark' : 'light';
    await setItem(KEYS.theme, stored);
  }
  setting.value = stored;
  apply();
}

/** Called when the admin session starts or ends (App.vue). */
export function setThemeUnlocked(value: boolean): void {
  if (unlocked.value === value) return;
  unlocked.value = value;
  apply();
}

export function useTheme() {
  async function setTheme(value: ThemeSetting): Promise<void> {
    setting.value = value;
    apply();
    await setItem(KEYS.theme, value);
  }
  return { theme: setting, setTheme };
}

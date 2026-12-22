// @vitest-environment jsdom
import { IonicVue } from '@ionic/vue';
import { mount, RouterLinkStub } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/api/http';
import type { Device } from '@/models/device';
import { initTheme, setThemeUnlocked } from '@/composables/useTheme';
import { clearStorageForTests, getItem, KEYS } from '@/native/storage';
import { useAuthStore } from '@/stores/auth';
import { useDeviceStore } from '@/stores/device';
import ProfileView from '@/views/ProfileView.vue';

const api = vi.hoisted(() => ({ registerDevice: vi.fn(), updateDevice: vi.fn() }));
vi.mock('@/api/devices', () => api);
vi.mock('@/api/auth', async (orig) => ({
  ...(await orig<object>()),
  login: vi.fn().mockResolvedValue({ kind: 'token', token: 'tok-1', expires: '', userName: 'Max' }),
}));
vi.mock('@/utils/toast', () => ({ showToast: vi.fn() }));
vi.mock('vue-router', async (orig) => ({ ...(await orig<object>()), useRoute: () => ({ query: {} }) }));
vi.mock('@ionic/vue', async (orig) => {
  const actual = await orig<typeof import('@ionic/vue')>();
  const { onMounted } = await import('vue');
  return { ...actual, onIonViewWillEnter: (fn: () => void) => onMounted(fn) };
});

const device = (extra: Partial<Device> = {}): Device => ({
  id: '11111111-1111-4111-8111-111111111111',
  platform: 'android',
  hasPushToken: true,
  name: 'Anna',
  pushArticles: true,
  pushMatchday: true,
  pushBirthdays: false,
  appVersion: '7.0.0',
  ...extra,
});

/** Mounts the view and waits until the device registration has settled. */
async function mountView() {
  const w = mount(ProfileView, {
    global: { plugins: [IonicVue], stubs: { RouterLink: RouterLinkStub, AppBar: true } },
  });
  await vi.waitFor(() => expect(w.find('.skel-row').exists()).toBe(false));
  return w;
}

const anyId = expect.stringMatching(/^[0-9a-f-]{36}$/);

/** Starts an admin session (the theme follows it like in App.vue). */
async function loginAdmin(): Promise<void> {
  await useAuthStore().login('max', 'geheim', 'install-1');
  setThemeUnlocked(true);
}

/** IonToggle emits ionChange from the web component; jsdom has no Ionic runtime, so dispatch it. */
function toggle(el: Element, checked: boolean): void {
  el.dispatchEvent(new CustomEvent('ionChange', { detail: { checked } }));
}

describe('Profil & Push', () => {
  beforeEach(async () => {
    await clearStorageForTests();
    setActivePinia(createPinia());
    api.registerDevice.mockReset().mockResolvedValue({ device: device(), secret: 's3cret', migrated: false });
    api.updateDevice.mockReset();
    setThemeUnlocked(false);
  });

  it('shows the server settings of this device', async () => {
    const w = await mountView();
    await vi.waitFor(() => expect(w.find('input[type="text"]').element).toHaveProperty('value', 'Anna'));
    const toggles = w.findAll('ion-toggle');
    expect(toggles).toHaveLength(2);
    expect(toggles.map((t) => (t.element as HTMLElement & { checked: boolean }).checked)).toEqual([true, true]);
  });

  it('shows Geburtstage and Darstellung only to admins, light by default', async () => {
    await initTheme();
    const w = await mountView();
    await vi.waitFor(() => expect(useDeviceStore().device).not.toBeNull());
    expect(w.text()).not.toContain('Geburtstage');
    expect(w.find('input[name="theme"]').exists()).toBe(false);
    expect(await getItem(KEYS.theme)).toBe('light');
    expect(document.documentElement.classList.contains('ion-palette-dark')).toBe(false);

    await loginAdmin();
    await vi.waitFor(() => expect(w.findAll('ion-toggle')).toHaveLength(3));
    expect(w.find('input[name="theme"]').exists()).toBe(true);
  });

  it('keeps the birthday switch for a device that still has it on, so it can be turned off', async () => {
    api.registerDevice.mockResolvedValue({
      device: device({ pushBirthdays: true }),
      secret: 's3cret',
      migrated: false,
    });
    const w = await mountView();
    await vi.waitFor(() => expect(w.findAll('ion-toggle')).toHaveLength(3));
    api.updateDevice.mockResolvedValueOnce(device({ pushBirthdays: false }));
    toggle(w.findAll('ion-toggle')[2]!.element, false);
    await vi.waitFor(() => expect(api.updateDevice).toHaveBeenCalledWith(anyId, 's3cret', { pushBirthdays: false }));
    await vi.waitFor(() => expect(w.findAll('ion-toggle')).toHaveLength(2));
  });

  it('saves a switch at once and rolls back when saving fails', async () => {
    await loginAdmin();
    const w = await mountView();
    await vi.waitFor(() => expect(useDeviceStore().device).not.toBeNull());
    const birthdays = w.findAll('ion-toggle')[2]!;

    api.updateDevice.mockResolvedValueOnce(device({ pushBirthdays: true }));
    toggle(birthdays.element, true);
    await vi.waitFor(() => expect(api.updateDevice).toHaveBeenCalledWith(anyId, 's3cret', { pushBirthdays: true }));
    await vi.waitFor(() => expect((birthdays.element as HTMLElement & { checked: boolean }).checked).toBe(true));

    api.updateDevice.mockRejectedValueOnce(new ApiError('offline'));
    toggle(birthdays.element, false);
    await vi.waitFor(() => expect(api.updateDevice).toHaveBeenCalledTimes(2));
    await vi.waitFor(() => expect((birthdays.element as HTMLElement & { checked: boolean }).checked).toBe(true));
  });

  it('saves the name on blur, only when it changed', async () => {
    const w = await mountView();
    await vi.waitFor(() => expect(w.find('input[type="text"]').element).toHaveProperty('value', 'Anna'));
    const input = w.find('input[type="text"]');
    await input.trigger('blur');
    expect(api.updateDevice).not.toHaveBeenCalled();
    api.updateDevice.mockResolvedValueOnce(device({ name: 'Anna B.' }));
    await input.setValue('  Anna B. ');
    await input.trigger('blur');
    await vi.waitFor(() => expect(api.updateDevice).toHaveBeenCalledWith(anyId, 's3cret', { name: 'Anna B.' }));
  });

  it('disables the settings when the device cannot be registered', async () => {
    api.registerDevice.mockRejectedValue(new ApiError('offline'));
    const w = await mountView();
    await vi.waitFor(() => expect(w.find('.notice').exists()).toBe(true));
    expect(w.find('input[type="text"]').attributes('disabled')).toBeDefined();
    expect(w.findAll('ion-toggle').every((t) => (t.element as HTMLElement & { disabled: boolean }).disabled)).toBe(
      true,
    );
  });

  it('switches the theme on the device only', async () => {
    await loginAdmin();
    const w = await mountView();
    await vi.waitFor(() => expect(w.find('input[value="dark"]').exists()).toBe(true));
    await w.find('input[value="dark"]').setValue(true);
    await vi.waitFor(async () => expect(await getItem(KEYS.theme)).toBe('dark'));
    expect(document.documentElement.classList.contains('ion-palette-dark')).toBe(true);
    expect(api.updateDevice).not.toHaveBeenCalled();
  });
});

// @vitest-environment jsdom
import { IonicVue } from '@ionic/vue';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/api/http';
import { useDeviceStore } from '@/stores/device';
import LoginView from '@/views/LoginView.vue';

const api = vi.hoisted(() => ({
  login: vi.fn(),
  confirmMfa: vi.fn(),
  logout: vi.fn(),
  fetchSession: vi.fn(),
  bearer: (t: string) => ({ Authorization: `Bearer ${t}` }),
}));
const nav = vi.hoisted(() => ({ navigate: vi.fn(), back: vi.fn() }));
vi.mock('@/api/auth', () => api);
vi.mock('@/utils/toast', () => ({ showToast: vi.fn() }));
vi.mock('@ionic/vue', async (orig) => ({
  ...(await orig<object>()),
  useIonRouter: () => ({ navigate: nav.navigate, back: nav.back, canGoBack: () => true }),
}));

const token = { kind: 'token', token: 't', expires: '2027-06-10T00:00:00Z', userName: 'Max' };

async function mountView() {
  setActivePinia(createPinia());
  const device = useDeviceStore();
  device.device = {
    id: 'install-1',
    platform: 'ios',
    hasPushToken: true,
    name: '',
    pushArticles: true,
    pushMatchday: true,
    pushBirthdays: false,
    appVersion: '7.0.0',
  };
  return mount(LoginView, { global: { plugins: [IonicVue] } });
}

async function fill(w: Awaited<ReturnType<typeof mountView>>, user: string, pass: string) {
  await w.find('input[name="username"]').setValue(user);
  await w.find('input[name="password"]').setValue(pass);
  await w.find('form').trigger('submit');
}

describe('Admin-Anmeldung', () => {
  beforeEach(() => {
    Object.values(api).forEach((f) => 'mockReset' in f && f.mockReset());
    nav.navigate.mockReset();
  });

  it('asks for both fields before sending', async () => {
    const w = await mountView();
    await fill(w, '', '');
    expect(w.find('.field__error').text()).toBe('Bitte Benutzername und Passwort eingeben.');
    expect(api.login).not.toHaveBeenCalled();
  });

  it('shows a wrong password at the password field', async () => {
    api.login.mockRejectedValue(new ApiError('http4xx', 401, 'invalid_credentials'));
    const w = await mountView();
    await fill(w, 'mmustermann', 'falsch');
    await vi.waitFor(() =>
      expect(w.find('.field--error .field__error').text()).toBe('Benutzername oder Passwort falsch.'),
    );
    expect(w.find('input[name="password"]').attributes('aria-invalid')).toBe('true');
    expect(api.login).toHaveBeenCalledWith('mmustermann', 'falsch', 'install-1');
  });

  it('logs in and opens the birthdays', async () => {
    api.login.mockResolvedValue(token);
    const w = await mountView();
    await fill(w, ' mmustermann ', 'geheim');
    await vi.waitFor(() => expect(nav.navigate).toHaveBeenCalledWith({ name: 'admin-birthdays' }, 'root', 'replace'));
    expect((w.find('input[name="password"]').element as HTMLInputElement).value).toBe('');
  });

  it('goes through the code step', async () => {
    api.login.mockResolvedValue({ kind: 'mfa', challenge: 'ch' });
    api.confirmMfa.mockRejectedValueOnce(new ApiError('http4xx', 401, 'invalid_code')).mockResolvedValueOnce(token);
    const w = await mountView();
    await fill(w, 'u', 'p');
    await vi.waitFor(() => expect(w.find('input[name="code"]').exists()).toBe(true));
    expect(w.find('input[name="code"]').attributes('autocomplete')).toBe('one-time-code');

    await w.find('input[name="code"]').setValue('111 111');
    await w.find('form').trigger('submit');
    await vi.waitFor(() => expect(w.find('.field__error').text()).toBe('Der Code ist falsch.'));
    expect(api.confirmMfa).toHaveBeenCalledWith('ch', '111111');

    await w.find('input[name="code"]').setValue('222222');
    await w.find('form').trigger('submit');
    await vi.waitFor(() => expect(nav.navigate).toHaveBeenCalled());
  });

  it('returns to the password step when the code step expired', async () => {
    api.login.mockResolvedValue({ kind: 'mfa', challenge: 'ch' });
    api.confirmMfa.mockRejectedValue(new ApiError('http4xx', 401, 'mfa_expired'));
    const w = await mountView();
    await fill(w, 'u', 'p');
    await vi.waitFor(() => expect(w.find('input[name="code"]').exists()).toBe(true));
    await w.find('input[name="code"]').setValue('123456');
    await w.find('form').trigger('submit');
    await vi.waitFor(() => expect(w.find('input[name="password"]').exists()).toBe(true));
    expect(w.find('.field__error').text()).toContain('abgelaufen');
  });
});

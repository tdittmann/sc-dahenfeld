// @vitest-environment jsdom
import { IonicVue } from '@ionic/vue';
import { mount, RouterLinkStub } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AdminBirthdaysView from '@/views/AdminBirthdaysView.vue';
import AdminPlayersView from '@/views/AdminPlayersView.vue';

const api = vi.hoisted(() => ({ fetchBirthdays: vi.fn(), fetchPlayers: vi.fn(), fetchTeamStats: vi.fn() }));
vi.mock('@/api/stats', () => api);
vi.mock('@ionic/vue', async (orig) => {
  const actual = await orig<typeof import('@ionic/vue')>();
  const { onMounted } = await import('vue');
  return { ...actual, onIonViewWillEnter: (fn: () => void) => onMounted(fn) };
});

const global = { plugins: [IonicVue], stubs: { RouterLink: RouterLinkStub, AppBar: true } };
const b = (id: number, name: string, birthday: string, age: number, days: number, next: string, leapDay = false) => ({
  id,
  name,
  birthday,
  age,
  days,
  next,
  leapDay,
});

async function asAdmin() {
  setActivePinia(createPinia());
  const { useAuthStore } = await import('@/stores/auth');
  const secure = (await import('@/native/secureStorage')) as unknown as { __keychain: Map<string, string> };
  secure.__keychain.set('adminToken', 'tok');
  const auth = useAuthStore();
  // No session check in this test: offline keeps the session.
  vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new TypeError('offline'));
  await auth.init();
}

describe('Admin: Geburtstage', () => {
  beforeEach(async () => {
    await asAdmin();
    api.fetchBirthdays.mockReset().mockResolvedValue({
      summary: { today: 1, week: 2, month: 3, total: 3 },
      items: [
        b(1, 'Jonas Muster', '2004-12-12', 22, 0, '2026-12-12'),
        b(2, 'Felix Probst', '1971-12-15', 54, 3, '2026-12-15'),
        b(3, 'Niklas Müller', '1996-02-29', 30, 78, '2027-02-28', true),
      ],
    });
  });

  it('shows KPIs, Heute, the age they turn and the 29.02. rule', async () => {
    const w = mount(AdminBirthdaysView, { global });
    await vi.waitFor(() => expect(w.findAll('.rows li')).toHaveLength(3));
    expect(w.find('.kpis .is-hot b').text()).toBe('1');
    const metas = w.findAll('.row__meta').map((m) => m.text());
    expect(metas).toEqual(['12.12.2004 · wird 22', '15.12.1971 · wird 55', '29.02.1996 · 2027 am 28.02. · wird 31']);
    expect(w.find('.bday-today').text()).toBe('Heute');
    expect(w.findAll('.days').map((d) => d.text())).toEqual(['0Tage', '3Tage', '78Tage']);
    expect(w.find('.admin-badge').text()).toContain('Nur für Administratoren · Stand');
  });

  it('filters instantly by name, ignoring accents', async () => {
    const w = mount(AdminBirthdaysView, { global });
    await vi.waitFor(() => expect(w.findAll('.rows li')).toHaveLength(3));
    await w.find('input[type="search"]').setValue('muller');
    expect(w.findAll('.row__title').map((t) => t.text())).toEqual(['Niklas Müller']);
    await w.find('input[type="search"]').setValue('xyz');
    expect(w.find('[role="status"]').text()).toBe('Keine Person gefunden.');
  });
});

describe('Admin: Spielerstatistik', () => {
  beforeEach(async () => {
    await asAdmin();
    const p = (id: number, name: string, sp: number, tore: number) => ({
      id,
      name,
      sp,
      s11: 0,
      ein: 0,
      aus: 0,
      min: sp * 80,
      s: 0,
      u: 0,
      n: 0,
      tore,
      gk: 0,
      grk: 0,
      rk: 0,
      kt: 0,
      kap: 0,
    });
    api.fetchPlayers.mockReset().mockResolvedValue({
      configured: true,
      summary: { players: 201, matches: 640, goals: 1436, seasons: 15 },
      items: [p(1, 'Leon Vorlage', 243, 50), p(2, 'Marco Exempel', 166, 80)],
    });
  });

  it('switches the top list with the chips', async () => {
    const w = mount(AdminPlayersView, { global });
    await vi.waitFor(() => expect(w.findAll('.rank__item')).toHaveLength(2));
    expect(w.findAll('.kpis b').map((k) => k.text())).toEqual(['201', '640', '1.436', '15']);
    expect(w.find('.rank__name').text()).toBe('Leon Vorlage');
    await w.findAll('.chips button')[1]!.trigger('click');
    expect(w.find('.rank__name').text()).toBe('Marco Exempel');
    expect(w.find('.rank').attributes('aria-label')).toBe('Meiste Tore');
    await w.findAll('.chips button')[2]!.trigger('click');
    expect(w.find('.rank__val').text()).toBe('19.440′');
  });
});

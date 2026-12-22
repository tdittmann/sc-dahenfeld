// @vitest-environment jsdom
import { IonicVue } from '@ionic/vue';
import { mount, RouterLinkStub } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { reactive } from 'vue';
import { toMatch } from '@/api/matches';
import type { CalendarItem } from '@/models/calendar';
import { clearStorageForTests } from '@/native/storage';
import CalendarView from '@/views/CalendarView.vue';
import { match } from '../mocks/fixtures';

const api = vi.hoisted(() => ({ fetchCalendar: vi.fn() }));
const query = vi.hoisted(() => ({ value: {} as Record<string, string> }));
vi.mock('@/api/calendar', () => api);
vi.mock('vue-router', async (orig) => ({
  ...(await orig<object>()),
  useRoute: () => reactive({ query: query.value }),
}));
vi.mock('@ionic/vue', async (orig) => {
  const actual = await orig<typeof import('@ionic/vue')>();
  const { onMounted } = await import('vue');
  return { ...actual, onIonViewWillEnter: (fn: () => void) => onMounted(fn) };
});

const items: CalendarItem[] = [
  {
    key: 'match-1',
    kind: 'match',
    date: '2026-12-13T14:30:00+01:00',
    hasTime: true,
    match: toMatch({ ...match(1).attributes, id: '1' }),
  },
  {
    key: 'event-7',
    kind: 'event',
    date: '2026-12-13T00:00:00+01:00',
    hasTime: false,
    event: { id: 7, title: 'Glühweinstand', endDate: null, place: 'Sportgelände', image: null },
  },
];

async function mountView() {
  const w = mount(CalendarView, {
    global: { plugins: [IonicVue], stubs: { RouterLink: RouterLinkStub, AppBar: true } },
  });
  await vi.waitFor(() => expect(w.find('.skel-row').exists()).toBe(false));
  return w;
}

describe('Kalender', () => {
  beforeEach(async () => {
    await clearStorageForTests();
    setActivePinia(createPinia());
    api.fetchCalendar.mockReset().mockImplementation(async (month: string) => (month === '2026-12' ? items : []));
  });

  it('opens the day from ?date= with dots and the day list', async () => {
    query.value = { date: '2026-12-13' };
    const w = await mountView();
    expect(api.fetchCalendar).toHaveBeenCalledWith('2026-12', expect.anything());
    expect(w.find('.cal-head h2').text()).toBe('Dezember 2026');
    const day = w.find('.cal__day.is-sel');
    expect(day.text()).toBe('13');
    expect(day.attributes('aria-label')).toBe('So, 13.12.2026, 1 Spiel, 1 Veranstaltung');
    expect(day.attributes('data-m')).toBeDefined();
    expect(day.attributes('data-e')).toBeDefined();
    expect(w.find('.block-head h2').text()).toBe('So, 13.12.2026');
    const rows = w.findAll('.rows .row');
    expect(rows).toHaveLength(2);
    expect(rows[0]!.text()).toContain('SC Dahenfeld – TSV Beispielhausen');
    expect(rows[0]!.text()).toContain('Heim · Kreisliga B4');
    expect(rows[1]!.text()).toContain('Glühweinstand');
  });

  it('switches months and shows an empty day', async () => {
    query.value = { date: '2026-12-13' };
    const w = await mountView();
    await w.findAll('.cal-head button')[1]!.trigger('click');
    await vi.waitFor(() => expect(w.find('.cal-head h2').text()).toBe('Januar 2027'));
    await vi.waitFor(() => expect(api.fetchCalendar).toHaveBeenLastCalledWith('2027-01', expect.anything()));
    await vi.waitFor(() =>
      expect(w.find('.data-note').text()).toBe('Keine Spiele oder Veranstaltungen an diesem Tag.'),
    );
    expect(w.find('.cal__day.is-sel').text()).toBe('1');
  });

  it('selects another day by tapping it', async () => {
    query.value = { date: '2026-12-13' };
    const w = await mountView();
    const days = w.findAll('.cal__day');
    await days.find((d) => d.text() === '20' && !d.classes('is-out'))!.trigger('click');
    expect(w.find('.block-head h2').text()).toBe('So, 20.12.2026');
    expect(w.findAll('.rows .row')).toHaveLength(0);
  });
});

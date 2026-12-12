// @vitest-environment jsdom
import { IonicVue } from '@ionic/vue';
import { mount, RouterLinkStub } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearStorageForTests } from '@/native/storage';
import EventsView from '@/views/EventsView.vue';
import EventView from '@/views/EventView.vue';

const api = vi.hoisted(() => ({ fetchEvents: vi.fn(), fetchEvent: vi.fn() }));
const platform = vi.hoisted(() => ({ openInBrowser: vi.fn(), isNative: () => false }));
vi.mock('@/api/events', () => api);
vi.mock('@/native/platform', async (orig) => ({ ...(await orig<object>()), openInBrowser: platform.openInBrowser }));
vi.mock('vue-router', async (orig) => ({
  ...(await orig<object>()),
  useRoute: () => ({ query: {} }),
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock('@ionic/vue', async (orig) => {
  const actual = await orig<typeof import('@ionic/vue')>();
  const { onMounted } = await import('vue');
  return { ...actual, onIonViewWillEnter: (fn: () => void) => onMounted(fn) };
});

const base = { endDate: null, time: null, today: false, place: '', image: null, imageAlt: '', teaser: '' };
const global = { plugins: [IonicVue], stubs: { RouterLink: RouterLinkStub, AppBar: true } };
const settled = async (w: ReturnType<typeof mount>) =>
  vi.waitFor(() => expect(w.find('.skel-row').exists()).toBe(false));

describe('Veranstaltungen', () => {
  beforeEach(async () => {
    await clearStorageForTests();
    setActivePinia(createPinia());
    api.fetchEvents.mockReset().mockImplementation(async (when: string) =>
      when === 'past'
        ? {
            year: 2026,
            items: [
              { ...base, id: 9, title: 'Winterfeier', date: '2026-12-05', time: '19:00', place: 'Hüttberghalle' },
            ],
          }
        : {
            year: 2026,
            items: [
              {
                ...base,
                id: 1,
                title: 'Glühweinstand',
                date: '2026-12-12',
                time: '17:00',
                place: 'Sportgelände',
                today: true,
              },
              { ...base, id: 2, title: 'Waldfest', date: '2027-05-01', endDate: '2027-05-02', place: 'Blockhütte' },
            ],
          },
    );
  });

  it('lists upcoming events with time, place, range and the Heute badge', async () => {
    const w = mount(EventsView, { global });
    await settled(w);
    const rows = w.findAll('.row');
    expect(rows[0]!.find('.row__meta').text()).toBe('Sa · 17:00 Uhr · Sportgelände');
    expect(rows[0]!.find('.bday-today').text()).toBe('Heute');
    expect(rows[1]!.find('.row__meta').text()).toBe('Sa · Blockhütte · bis 02.05.');
    expect(rows[1]!.find('.bday-today').exists()).toBe(false);
    expect(w.findAll('[role="tab"]').map((t) => t.text())).toEqual(['Demnächst', 'Vergangen 2026']);
  });

  it('loads the past events only when their tab opens', async () => {
    const w = mount(EventsView, { global });
    await settled(w);
    expect(api.fetchEvents).not.toHaveBeenCalledWith('past', expect.anything());
    await w.find('#ev-tab-past').trigger('click');
    await vi.waitFor(() => expect(w.find('.row__title').text()).toBe('Winterfeier'));
  });

  it('shows the empty state', async () => {
    api.fetchEvents.mockReset().mockResolvedValue({ year: 2026, items: [] });
    const w = mount(EventsView, { global });
    await settled(w);
    expect(w.find('.state h2').text()).toBe('Keine Termine');
  });
});

describe('Veranstaltung', () => {
  beforeEach(async () => {
    await clearStorageForTests();
    platform.openInBrowser.mockReset();
    api.fetchEvent.mockReset().mockResolvedValue({
      ...base,
      id: 3,
      title: 'Generalversammlung',
      date: '2027-03-12',
      time: '19:30',
      place: 'Sportgaststätte am Mönchswald',
      html: '<p>Alle Mitglieder sind eingeladen.</p><script>alert(1)</script>',
      url: '',
    });
  });

  it('shows date, time, place and the cleaned description; route opens only on tap', async () => {
    const w = mount(EventView, { props: { id: '3' }, global });
    await settled(w);
    expect(w.find('h1').text()).toBe('Generalversammlung');
    expect(w.findAll('.row__title').map((r) => r.text())).toEqual([
      'Freitag, 12.03.2027',
      '19:30 Uhr',
      'Sportgaststätte am Mönchswald',
    ]);
    expect(w.find('.prose').html()).not.toContain('script');
    expect(platform.openInBrowser).not.toHaveBeenCalled();
    await w.find('.row--btn').trigger('click');
    expect(platform.openInBrowser).toHaveBeenCalledWith(
      'https://www.openstreetmap.org/search?query=Sportgastst%C3%A4tte%20am%20M%C3%B6nchswald',
    );
  });

  it('shows the range of a multi-day event', async () => {
    api.fetchEvent.mockResolvedValue({
      ...base,
      id: 4,
      title: 'Waldfest',
      date: '2027-05-01',
      endDate: '2027-05-02',
      html: '',
      url: '',
    });
    const w = mount(EventView, { props: { id: '4' }, global });
    await settled(w);
    expect(w.find('.row__title').text()).toBe('Samstag, 01.05.2027 – Sonntag, 02.05.2027');
    expect(w.find('.prose').exists()).toBe(false);
  });
});

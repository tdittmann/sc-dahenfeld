// @vitest-environment jsdom
import { IonicVue } from '@ionic/vue';
import { mount, RouterLinkStub } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/api/http';
import { writeCache } from '@/composables/cache';
import { clearStorageForTests } from '@/native/storage';
import ChronicleView from '@/views/ChronicleView.vue';

const api = vi.hoisted(() => ({ fetchChronicle: vi.fn() }));
vi.mock('@/api/chronicle', () => api);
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

const global = { plugins: [IonicVue], stubs: { RouterLink: RouterLinkStub, AppBar: true } };
const settled = async (w: ReturnType<typeof mount>) =>
  vi.waitFor(() => expect(w.find('.skel-row').exists()).toBe(false));

const chronicle = {
  title: 'Spaß am Sport...',
  subtitle: '... ist das Motto des SC Dahenfeld.',
  entries: [
    { id: 12, title: 'Von der Gründung zur ersten Spielzeit', year: '1946', teaser: 'Schon vor dem SC …' },
    { id: 13, title: 'Die Jugend im Vordergrund', year: null, teaser: '' },
  ],
};

describe('Chronik', () => {
  beforeEach(async () => {
    await clearStorageForTests();
    setActivePinia(createPinia());
    api.fetchChronicle.mockReset().mockResolvedValue(chronicle);
  });

  it('shows title, lead and the chapters in order; a chapter opens its article', async () => {
    const w = mount(ChronicleView, { global });
    await settled(w);
    expect(w.find('h1').text()).toBe('Spaß am Sport...');
    expect(w.find('.chron__lead').text()).toBe('... ist das Motto des SC Dahenfeld.');
    const items = w.findAll('.chron__item');
    expect(items.map((i) => i.find('.chron__title').text())).toEqual([
      'Von der Gründung zur ersten Spielzeit',
      'Die Jugend im Vordergrund',
    ]);
    expect(items[0]!.find('.chron__year').text()).toBe('1946');
    expect(w.findAllComponents(RouterLinkStub)[0]!.props('to')).toEqual({ name: 'article', params: { id: 12 } });
  });

  it('leaves out a missing period and teaser instead of guessing', async () => {
    const w = mount(ChronicleView, { global });
    await settled(w);
    const second = w.findAll('.chron__item')[1]!;
    expect(second.find('.chron__year').exists()).toBe(false);
    expect(second.find('.chron__text').exists()).toBe(false);
  });

  it('shows the empty state without chapters and no head without texts', async () => {
    api.fetchChronicle.mockResolvedValue({ title: '', subtitle: '', entries: [] });
    const w = mount(ChronicleView, { global });
    await settled(w);
    expect(w.find('.article-head').exists()).toBe(false);
    expect(w.find('.state h2').text()).toBe('Noch keine Kapitel');
  });

  it('shows the error state with retry', async () => {
    api.fetchChronicle.mockRejectedValueOnce(new ApiError('http5xx', 500)).mockResolvedValue(chronicle);
    const w = mount(ChronicleView, { global });
    await vi.waitFor(() => expect(w.find('.state[role="alert"]').exists()).toBe(true));
    await w.find('.state button').trigger('click');
    await vi.waitFor(() => expect(w.findAll('.chron__item')).toHaveLength(2));
  });

  it('shows the cached chronicle with the offline note when the network fails', async () => {
    await writeCache('chronicle', chronicle);
    api.fetchChronicle.mockRejectedValue(new ApiError('offline'));
    const w = mount(ChronicleView, { global });
    await vi.waitFor(() => expect(w.find('.notice--offline').exists()).toBe(true));
    expect(w.findAll('.chron__item')).toHaveLength(2);
  });
});

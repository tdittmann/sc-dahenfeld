// @vitest-environment jsdom
import { IonicVue } from '@ionic/vue';
import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/api/http';
import { toSummary } from '@/api/articles';
import { toMatch } from '@/api/matches';
import { clearStorageForTests } from '@/native/storage';
import NewsView from '@/views/NewsView.vue';
import { article, match } from '../mocks/fixtures';

const api = vi.hoisted(() => ({ fetchArticles: vi.fn(), fetchWeekend: vi.fn() }));
vi.mock('@/api/articles', async (orig) => ({ ...(await orig<object>()), fetchArticles: api.fetchArticles }));
vi.mock('@/api/matches', async (orig) => ({ ...(await orig<object>()), fetchWeekend: api.fetchWeekend }));
vi.mock('@/composables/usePush', () => ({ askPermission: vi.fn() }));

// Ionic fires onIonViewDidEnter only inside a real router outlet: run the hook on mount instead.
vi.mock('@ionic/vue', async (orig) => {
  const actual = await orig<typeof import('@ionic/vue')>();
  const { onMounted } = await import('vue');
  return { ...actual, onIonViewDidEnter: (fn: () => void) => onMounted(fn) };
});

const page = (n: number) => ({
  items: Array.from({ length: n }, (_, i) => toSummary({ ...article(100 - i).attributes, id: String(100 - i) })),
  total: n,
  offset: 0,
  limit: 20,
  hasMore: false,
});
const weekend = { from: '2026-12-11', to: '2026-12-13', matches: [toMatch({ ...match(1).attributes, id: '1' })] };

function mountView() {
  return mount(NewsView, {
    global: { plugins: [IonicVue], stubs: { RouterLink: RouterLinkStub, AppBar: true } },
  });
}

describe('News start screen', () => {
  beforeEach(async () => {
    await clearStorageForTests();
    setActivePinia(createPinia());
    api.fetchArticles.mockReset();
    api.fetchWeekend.mockReset();
  });

  it('shows the Spielwochenende block, the lead story and the rows', async () => {
    api.fetchArticles.mockResolvedValue(page(5));
    api.fetchWeekend.mockResolvedValue(weekend);
    const w = mountView();
    await vi.waitFor(() => expect(w.find('.lead').exists()).toBe(true));
    await vi.waitFor(() => expect(w.find('.mw').exists()).toBe(true));
    expect(w.find('.lead__title').text()).toBe('Testbeitrag 100');
    expect(w.findAll('.rows .row')).toHaveLength(4);
    expect(w.text()).toContain('Das waren alle Beiträge.');
    expect(w.find('.notice--offline').exists()).toBe(false);
  });

  it('hides the Spielwochenende block without upcoming matches', async () => {
    api.fetchArticles.mockResolvedValue(page(2));
    api.fetchWeekend.mockResolvedValue({ from: null, to: null, matches: [] });
    const w = mountView();
    await vi.waitFor(() => expect(w.find('.lead').exists()).toBe(true));
    expect(w.find('.mw').exists()).toBe(false);
  });

  it('shows the error state with retry when nothing is cached', async () => {
    api.fetchArticles.mockRejectedValue(new ApiError('offline'));
    api.fetchWeekend.mockRejectedValue(new ApiError('offline'));
    const w = mountView();
    await vi.waitFor(() => expect(w.find('.state').text()).toContain('Keine Verbindung'));
    expect(w.text()).not.toContain('Noch keine Beiträge');
    api.fetchArticles.mockResolvedValue(page(3));
    await w.find('.state button').trigger('click');
    await vi.waitFor(() => expect(w.find('.lead').exists()).toBe(true));
  });

  it('shows cached news with the offline note when the network fails', async () => {
    api.fetchArticles.mockResolvedValue(page(3));
    api.fetchWeekend.mockResolvedValue(weekend);
    const first = mountView();
    await vi.waitFor(() => expect(first.find('.mw').exists()).toBe(true));
    await flushPromises();
    first.unmount();

    setActivePinia(createPinia());
    api.fetchArticles.mockRejectedValue(new ApiError('offline'));
    api.fetchWeekend.mockRejectedValue(new ApiError('offline'));
    const w = mountView();
    await vi.waitFor(() => expect(w.find('.notice--offline').exists()).toBe(true));
    expect(w.find('.notice--offline').text()).toMatch(/^Offline – zuletzt aktualisiert/);
    expect(w.find('.lead__title').text()).toBe('Testbeitrag 100');
    expect(w.find('.mw').exists()).toBe(true);
  });
});

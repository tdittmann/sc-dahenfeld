// @vitest-environment jsdom
import { IonicVue } from '@ionic/vue';
import { mount, RouterLinkStub } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { toSummary } from '@/api/articles';
import { clearStorageForTests } from '@/native/storage';
import CategoryView from '@/views/CategoryView.vue';
import { article } from '../mocks/fixtures';

const api = vi.hoisted(() => ({ fetchArticles: vi.fn() }));
vi.mock('@/api/articles', async (orig) => ({ ...(await orig<object>()), fetchArticles: api.fetchArticles }));
vi.mock('vue-router', async (orig) => ({ ...(await orig<object>()), useRoute: () => ({ query: {} }) }));
vi.mock('@ionic/vue', async (orig) => {
  const actual = await orig<typeof import('@ionic/vue')>();
  const { onMounted } = await import('vue');
  return { ...actual, onIonViewDidEnter: (fn: () => void) => onMounted(fn) };
});

const page = (ids: number[], hasMore = false) => ({
  items: ids.map((id) => toSummary({ ...article(id).attributes, id: String(id) })),
  total: ids.length,
  offset: 0,
  limit: 20,
  hasMore,
});

function mountView() {
  return mount(CategoryView, {
    props: { id: '8' },
    global: { plugins: [IonicVue], stubs: { RouterLink: RouterLinkStub, AppBar: true } },
  });
}

describe('Kategorieliste', () => {
  beforeEach(async () => {
    await clearStorageForTests();
    setActivePinia(createPinia());
    api.fetchArticles.mockReset();
  });

  it('loads the articles of its category as lead story + rows', async () => {
    api.fetchArticles.mockResolvedValue(page([30, 29, 28]));
    const w = mountView();
    await vi.waitFor(() => expect(w.find('.lead').exists()).toBe(true));
    expect(api.fetchArticles).toHaveBeenCalledWith(0, 8);
    expect(w.findAll('.rows li')).toHaveLength(2);
    expect(w.find('.load-more__end').text()).toContain('Das waren alle Beiträge.');
  });

  it('shows the category empty state', async () => {
    api.fetchArticles.mockResolvedValue(page([]));
    const w = mountView();
    await vi.waitFor(() => expect(w.find('.state').exists()).toBe(true));
    expect(w.find('.state p').text()).toBe('In dieser Kategorie gibt es noch keine Beiträge.');
  });
});

// @vitest-environment jsdom
import { IonicVue } from '@ionic/vue';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { KEYS, clearStorageForTests, getItem, setItem } from '@/native/storage';
import { useNavigationStore } from '@/stores/navigation';
import { moveItem } from '@/utils/reorder';
import FavouritesView from '@/views/FavouritesView.vue';
import { navigation } from '../mocks/fixtures';

const ionic = vi.hoisted(() => ({ back: vi.fn(), navigate: vi.fn(), open: vi.fn() }));
vi.mock('@/api/navigation', async (orig) => {
  const actual = await orig<typeof import('@/api/navigation')>();
  return { ...actual, fetchNavigation: async () => actual.toGroups(navigation.data.attributes.groups) };
});
vi.mock('@ionic/vue', async (orig) => {
  const actual = await orig<typeof import('@ionic/vue')>();
  return {
    ...actual,
    useIonRouter: () => ({ canGoBack: () => true, back: ionic.back, navigate: ionic.navigate }),
    menuController: { open: ionic.open },
  };
});

describe('moveItem', () => {
  it('moves an item and ignores invalid indices', () => {
    expect(moveItem([1, 2, 3], 0, 2)).toEqual([2, 3, 1]);
    expect(moveItem([1, 2, 3], 2, 0)).toEqual([3, 1, 2]);
    expect(moveItem([1, 2, 3], 1, 5)).toEqual([1, 2, 3]);
  });
});

describe('Favoriten bearbeiten', () => {
  beforeEach(async () => {
    await clearStorageForTests();
    setActivePinia(createPinia());
    Object.values(ionic).forEach((f) => f.mockReset());
  });

  async function mountWith(ids: number[]) {
    await setItem(KEYS.favourites, ids);
    await useNavigationStore().init();
    return mount(FavouritesView, { global: { plugins: [IonicVue] } });
  }

  const titles = (w: ReturnType<typeof mount>) => w.findAll('.row__title').map((t) => t.text());

  it('lists the favourites with their group; URL entries note the browser', async () => {
    const w = await mountWith([205, 202]);
    expect(titles(w)).toEqual(['Jetzt buchen', 'Veranstaltungen']);
    expect(w.findAll('.row__meta').map((m) => m.text())).toEqual(['motsch.Arena · öffnet den Browser', 'SC Dahenfeld']);
    expect(w.find('.fav-remove').attributes('aria-label')).toBe('Jetzt buchen entfernen');
  });

  it('saves a new order from the drag handle', async () => {
    const w = await mountWith([201, 202, 204]);
    const complete = vi.fn();
    w.findComponent({ name: 'IonReorderGroup' }).vm.$emit('ionReorderEnd', { detail: { from: 0, to: 2, complete } });
    await vi.waitFor(async () => expect(await getItem(KEYS.favourites)).toEqual([202, 204, 201]));
    expect(complete).toHaveBeenCalledWith(false);
    await vi.waitFor(() => expect(titles(w)).toEqual(['Veranstaltungen', 'Die Arena', 'News']));
  });

  it('removes favourites; after the last one the empty state shows', async () => {
    const w = await mountWith([201]);
    await w.find('.fav-remove').trigger('click');
    await vi.waitFor(async () => expect(await getItem(KEYS.favourites)).toEqual([]));
    await vi.waitFor(() => expect(w.find('.state h2').text()).toBe('Keine Favoriten'));
  });

  it('goes back and opens the menu on Fertig', async () => {
    const w = await mountWith([201]);
    await w.find('.fav-done').trigger('click');
    expect(ionic.back).toHaveBeenCalled();
    await vi.waitFor(() => expect(ionic.open).toHaveBeenCalled());
  });
});

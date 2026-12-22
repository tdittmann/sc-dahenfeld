import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import { fetchNavigation } from '@/api/navigation';
import { useResource } from '@/composables/useResource';
import type { NavEntry, NavGroup } from '@/models/navigation';
import { KEYS, getItem, setItem } from '@/native/storage';

/** Group key for "Favoriten" in the open-groups list (menu ids are positive). */
export const FAV_GROUP = -1;
/** Group key for the app's own "Admin" group (only with an admin session). */
export const ADMIN_GROUP = -2;

/**
 * App menu from "App-Navigation" (M-8) + favourites (M-12, device only) + which groups are open.
 */
export const useNavigationStore = defineStore('navigation', () => {
  const menu = useResource<NavGroup[]>((signal) => fetchNavigation(signal), { cacheKey: 'navigation' });
  const favouriteIds = ref<number[]>([]);
  const openGroups = ref<number[] | null>(null);
  let initialised = false;

  const groups = computed<NavGroup[]>(() => menu.data.value ?? []);

  const entriesById = computed(() => {
    const map = new Map<number, NavEntry>();
    for (const g of groups.value) for (const e of g.items) map.set(e.id, e);
    return map;
  });

  /** Favourites in the user's order; entries no longer in the menu disappear automatically. */
  const favourites = computed<NavEntry[]>(() =>
    favouriteIds.value.map((id) => entriesById.value.get(id)).filter((e): e is NavEntry => !!e),
  );

  /** Default open groups: with favourites "Favoriten" + first group, else the first three groups. */
  const defaultOpen = computed<number[]>(() =>
    favourites.value.length
      ? [FAV_GROUP, ...groups.value.slice(0, 1).map((g) => g.id)]
      : groups.value.slice(0, 3).map((g) => g.id),
  );

  const isOpen = (groupId: number): boolean => (openGroups.value ?? defaultOpen.value).includes(groupId);

  async function init(): Promise<void> {
    if (initialised) return;
    initialised = true;
    favouriteIds.value = (await getItem<number[]>(KEYS.favourites)) ?? [];
    openGroups.value = await getItem<number[]>(KEYS.openGroups);
    await menu.load();
    // Forget favourites that were removed from "App-Navigation" (only with a fresh menu).
    if (menu.data.value && !menu.stale.value) {
      const valid = favouriteIds.value.filter((id) => entriesById.value.has(id));
      if (valid.length !== favouriteIds.value.length) await saveFavourites(valid);
    }
  }

  async function saveFavourites(ids: number[]): Promise<void> {
    favouriteIds.value = ids;
    await setItem(KEYS.favourites, [...ids]);
  }

  const isFavourite = (id: number): boolean => favouriteIds.value.includes(id);

  /** Adds or removes a favourite; returns true when it is a favourite afterwards. */
  async function toggleFavourite(id: number): Promise<boolean> {
    const add = !isFavourite(id);
    await saveFavourites(add ? [...favouriteIds.value, id] : favouriteIds.value.filter((f) => f !== id));
    return add;
  }

  async function reorderFavourites(ids: number[]): Promise<void> {
    await saveFavourites(ids);
  }

  async function toggleGroup(groupId: number): Promise<void> {
    const current = openGroups.value ?? defaultOpen.value;
    openGroups.value = current.includes(groupId) ? current.filter((g) => g !== groupId) : [...current, groupId];
    await setItem(KEYS.openGroups, [...openGroups.value]);
  }

  return {
    menu,
    groups,
    entriesById,
    favourites,
    isOpen,
    isFavourite,
    init,
    toggleFavourite,
    reorderFavourites,
    toggleGroup,
  };
});

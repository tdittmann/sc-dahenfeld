<script setup lang="ts">
import { computed } from 'vue';
import { de } from '@/i18n/de';
import { useNavigationStore } from '@/stores/navigation';
import { showToast } from '@/utils/toast';
import AppIcon from './AppIcon.vue';

/** Star in the app bar of a page opened from the menu (M-12). Hidden when the entry is unknown. */
const props = defineProps<{ menuId: number }>();
const nav = useNavigationStore();
const entry = computed(() => nav.entriesById.get(props.menuId));
const active = computed(() => nav.isFavourite(props.menuId));

async function toggle(): Promise<void> {
  const added = await nav.toggleFavourite(props.menuId);
  await showToast(added ? de.menu.favAdded : de.menu.favRemoved);
}
</script>

<template>
  <button
    v-if="entry"
    class="icon-btn fav-btn"
    type="button"
    :aria-pressed="active"
    :aria-label="de.menu.favourites"
    @click="toggle"
  >
    <AppIcon :name="active ? 'star-fill' : 'star'" />
  </button>
</template>

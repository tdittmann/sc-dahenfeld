<script setup lang="ts">
import {
  IonContent,
  IonHeader,
  IonPage,
  IonReorder,
  IonReorderGroup,
  IonToolbar,
  menuController,
  useIonRouter,
  type ReorderEndCustomEvent,
} from '@ionic/vue';
import { computed } from 'vue';
import AppIcon from '@/components/AppIcon.vue';
import MenuEntryIcon from '@/components/MenuEntryIcon.vue';
import StateBlock from '@/components/StateBlock.vue';
import { de } from '@/i18n/de';
import type { NavEntry } from '@/models/navigation';
import { useNavigationStore } from '@/stores/navigation';
import { moveItem } from '@/utils/reorder';

/**
 * Favoriten bearbeiten (spec §4.13.8.6, M-12): reorder by drag handle, remove. Saved on the device
 * immediately; "Fertig" / close go back and open the menu again.
 */
const nav = useNavigationStore();
const router = useIonRouter();

const groupTitle = computed(() => {
  const map = new Map<number, string>();
  for (const g of nav.groups) for (const e of g.items) map.set(e.id, g.title);
  return map;
});

const isExternal = (e: NavEntry) => e.type === 'url' || e.type === 'web';
const meta = (e: NavEntry) =>
  [groupTitle.value.get(e.id), isExternal(e) ? de.favourites.opensBrowser : ''].filter(Boolean).join(' · ');

async function onReorder(event: ReorderEndCustomEvent): Promise<void> {
  const { from, to } = event.detail;
  // Vue renders the new order from the store; Ionic must not move the DOM nodes itself.
  event.detail.complete(false);
  await nav.reorderFavourites(
    moveItem(
      nav.favourites.map((f) => f.id),
      from,
      to,
    ),
  );
}

async function remove(entry: NavEntry): Promise<void> {
  await nav.toggleFavourite(entry.id);
}

async function close(): Promise<void> {
  if (router.canGoBack()) router.back();
  else router.navigate('/news', 'back', 'replace');
  await menuController.open();
}
</script>

<template>
  <IonPage>
    <IonHeader>
      <IonToolbar class="app-toolbar">
        <div class="app-bar__inner">
          <button class="icon-btn" type="button" :aria-label="de.favourites.close" @click="close">
            <AppIcon name="close" />
          </button>
          <h1 class="app-bar__title">{{ de.favourites.title }}</h1>
          <button class="icon-btn fav-done" type="button" @click="close">{{ de.favourites.done }}</button>
        </div>
      </IonToolbar>
    </IonHeader>
    <IonContent>
      <StateBlock
        v-if="!nav.favourites.length"
        icon="star"
        :title="de.favourites.emptyTitle"
        :text="de.favourites.emptyText"
      />
      <template v-else>
        <p class="set-hint fav-hint">{{ de.favourites.hint }}</p>
        <IonReorderGroup
          class="rows"
          role="list"
          :aria-label="de.favourites.listLabel"
          :disabled="false"
          @ion-reorder-end="onReorder"
        >
          <div v-for="entry in nav.favourites" :key="entry.id" role="listitem" class="row fav-row">
            <button
              class="icon-btn fav-remove"
              type="button"
              :aria-label="de.favourites.remove(entry.title)"
              @click="remove(entry)"
            >
              <AppIcon name="close" />
            </button>
            <MenuEntryIcon :name="entry.icon" />
            <div class="row__main">
              <div class="row__title">{{ entry.title }}</div>
              <div v-if="meta(entry)" class="row__meta">{{ meta(entry) }}</div>
            </div>
            <IonReorder class="fav-grip"><AppIcon name="grip" /></IonReorder>
          </div>
        </IonReorderGroup>
        <p class="data-note">{{ de.favourites.note }}</p>
      </template>
    </IonContent>
  </IonPage>
</template>

<style scoped>
.app-bar__inner {
  display: flex;
  align-items: center;
  gap: var(--space-1);
  min-height: var(--app-bar-h);
}
.app-bar__title {
  flex: 1;
}
.fav-hint {
  padding-top: var(--space-4);
  padding-bottom: var(--space-3);
}
</style>

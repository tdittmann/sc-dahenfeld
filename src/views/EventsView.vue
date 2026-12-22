<script setup lang="ts">
import {
  IonContent,
  IonPage,
  IonRefresher,
  IonRefresherContent,
  onIonViewWillEnter,
  type RefresherCustomEvent,
} from '@ionic/vue';
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { fetchEvents } from '@/api/events';
import AppBar from '@/components/AppBar.vue';
import EventRow from '@/components/EventRow.vue';
import FavouriteButton from '@/components/FavouriteButton.vue';
import OfflineNotice from '@/components/OfflineNotice.vue';
import SkeletonRows from '@/components/SkeletonRows.vue';
import StateBlock from '@/components/StateBlock.vue';
import { useResource } from '@/composables/useResource';
import { de } from '@/i18n/de';
import type { EventList } from '@/models/event';
import { useNavigationStore } from '@/stores/navigation';

/** Veranstaltungen (spec §4.11, §4.13.8.7): Demnächst · Vergangen {Jahr}, same rules as the website. */
type Tab = 'upcoming' | 'past';

const route = useRoute();
const nav = useNavigationStore();
const menuId = computed(() => Number(route.query.m) || 0);
const entry = computed(() => (menuId.value ? nav.entriesById.get(menuId.value) : undefined));

const tab = ref<Tab>('upcoming');
const tabs: Tab[] = ['upcoming', 'past'];
const lists = {
  upcoming: useResource<EventList>(
    (s) => fetchEvents('upcoming', s),
    { cacheKey: 'events:upcoming' },
    (d) => !d.items.length,
  ),
  past: useResource<EventList>(
    (s) => fetchEvents('past', s),
    { cacheKey: 'events:past' },
    (d) => !d.items.length,
  ),
};
const list = computed(() => lists[tab.value]);
const year = computed(() => lists.upcoming.data.value?.year ?? lists.past.data.value?.year ?? new Date().getFullYear());

watch(tab, (t) => void lists[t].load());
onIonViewWillEnter(() => void list.value.load());

function onTabKey(event: KeyboardEvent): void {
  if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
  event.preventDefault();
  tab.value = tab.value === 'upcoming' ? 'past' : 'upcoming';
  document.getElementById(`ev-tab-${tab.value}`)?.focus();
}

async function onRefresh(event: RefresherCustomEvent): Promise<void> {
  await list.value.load();
  await event.target.complete();
}
</script>

<template>
  <IonPage>
    <AppBar :title="entry?.heading || de.events.title">
      <template #end><FavouriteButton v-if="menuId" :menu-id="menuId" /></template>
    </AppBar>
    <IonContent>
      <IonRefresher slot="fixed" @ion-refresh="onRefresh"><IonRefresherContent /></IonRefresher>

      <div class="seg" role="tablist" :aria-label="de.events.tabsLabel" @keydown="onTabKey">
        <button
          v-for="t in tabs"
          :id="`ev-tab-${t}`"
          :key="t"
          type="button"
          role="tab"
          :aria-selected="tab === t"
          aria-controls="ev-panel"
          :tabindex="tab === t ? 0 : -1"
          @click="tab = t"
        >
          {{ t === 'upcoming' ? de.events.upcoming : de.events.past(year) }}
        </button>
      </div>
      <OfflineNotice v-if="list.stale.value" :updated-at="list.updatedAt.value" />

      <div id="ev-panel" role="tabpanel" :aria-labelledby="`ev-tab-${tab}`">
        <SkeletonRows v-if="list.loading.value" :count="4" :label="de.common.loading" />
        <StateBlock v-else-if="list.error.value && !list.data.value" :error="list.error.value" @retry="list.load()" />
        <StateBlock
          v-else-if="list.isEmpty.value"
          icon="calendar"
          :title="de.events.emptyTitle"
          :text="tab === 'upcoming' ? de.events.emptyUpcoming : de.events.emptyPast"
        />
        <ul v-else-if="list.data.value" class="rows" role="list" style="border-top: 0">
          <li v-for="e in list.data.value.items" :key="e.id"><EventRow :event="e" /></li>
        </ul>
      </div>
    </IonContent>
  </IonPage>
</template>

<style scoped>
.seg {
  position: sticky;
  top: 0;
  z-index: 2;
}
</style>

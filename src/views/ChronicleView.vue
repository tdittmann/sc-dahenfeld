<script setup lang="ts">
import {
  IonContent,
  IonPage,
  IonRefresher,
  IonRefresherContent,
  onIonViewWillEnter,
  type RefresherCustomEvent,
} from '@ionic/vue';
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { fetchChronicle } from '@/api/chronicle';
import AppBar from '@/components/AppBar.vue';
import FavouriteButton from '@/components/FavouriteButton.vue';
import OfflineNotice from '@/components/OfflineNotice.vue';
import SkeletonRows from '@/components/SkeletonRows.vue';
import StateBlock from '@/components/StateBlock.vue';
import { useResource } from '@/composables/useResource';
import { de } from '@/i18n/de';
import type { Chronicle } from '@/models/chronicle';
import { useNavigationStore } from '@/stores/navigation';

/**
 * Chronik (spec §4.13.8.7, mockup chronik.html): title + lead from the backend options, then the
 * chapters as a timeline like the website's Geschichte page; a chapter opens its article.
 */
const route = useRoute();
const nav = useNavigationStore();
const menuId = computed(() => Number(route.query.m) || 0);
const entry = computed(() => (menuId.value ? nav.entriesById.get(menuId.value) : undefined));

const chronicle = useResource<Chronicle>(
  (s) => fetchChronicle(s),
  { cacheKey: 'chronicle' },
  (c) => !c.entries.length,
);
onIonViewWillEnter(() => void chronicle.load());

const c = computed(() => chronicle.data.value);
const title = computed(() => entry.value?.heading || entry.value?.title || de.chronicle.title);

async function onRefresh(ev: RefresherCustomEvent): Promise<void> {
  await chronicle.load();
  await ev.target.complete();
}
</script>

<template>
  <IonPage>
    <AppBar :title="title" :back="!menuId">
      <template #end><FavouriteButton v-if="menuId" :menu-id="menuId" /></template>
    </AppBar>
    <IonContent>
      <IonRefresher slot="fixed" @ion-refresh="onRefresh"><IonRefresherContent /></IonRefresher>
      <OfflineNotice v-if="chronicle.stale.value" :updated-at="chronicle.updatedAt.value" />

      <SkeletonRows v-if="chronicle.loading.value" :count="5" :label="de.common.loading" />
      <StateBlock v-else-if="chronicle.error.value && !c" :error="chronicle.error.value" @retry="chronicle.load()" />

      <template v-else-if="c">
        <header v-if="c.title || c.subtitle" class="article-head">
          <h1 v-if="c.title">{{ c.title }}</h1>
          <p v-if="c.subtitle" class="chron__lead">{{ c.subtitle }}</p>
        </header>
        <StateBlock
          v-if="chronicle.isEmpty.value"
          icon="history"
          :title="de.chronicle.emptyTitle"
          :text="de.chronicle.emptyText"
        />
        <ol v-else class="chron" role="list">
          <li v-for="ch in c.entries" :key="ch.id">
            <RouterLink class="chron__item" :to="{ name: 'article', params: { id: ch.id } }">
              <span v-if="ch.year" class="chron__year">{{ ch.year }}</span>
              <span class="chron__title">{{ ch.title }}</span>
              <span v-if="ch.teaser" class="chron__text">{{ ch.teaser }}</span>
            </RouterLink>
          </li>
        </ol>
      </template>
    </IonContent>
  </IonPage>
</template>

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
import { fetchEvent } from '@/api/events';
import AppBar from '@/components/AppBar.vue';
import AppIcon from '@/components/AppIcon.vue';
import ArticleBody from '@/components/ArticleBody.vue';
import ShareButton from '@/components/ShareButton.vue';
import OfflineNotice from '@/components/OfflineNotice.vue';
import SkeletonRows from '@/components/SkeletonRows.vue';
import StateBlock from '@/components/StateBlock.vue';
import { useResource } from '@/composables/useResource';
import { de } from '@/i18n/de';
import type { EventDetail } from '@/models/event';
import { openInBrowser } from '@/native/platform';
import { dayDate, formatLongDate } from '@/utils/dates';

/** Veranstaltung (spec §4.11, §4.13.8.7): image, date, time, place (route on tap), description. */
const props = defineProps<{ id: string }>();

const event = useResource<EventDetail>(
  (s) => fetchEvent(Number(props.id), s),
  { cacheKey: `event:${props.id}` },
  () => false,
);
onIonViewWillEnter(() => void event.load());

const e = computed(() => event.data.value);
const when = computed(() => {
  const x = e.value;
  if (!x) return '';
  const first = formatLongDate(dayDate(x.date));
  return x.endDate ? `${first} – ${formatLongDate(dayDate(x.endDate))}` : first;
});

function openRoute(): void {
  if (!e.value?.place) return;
  // Opened by the user's tap only (no map is loaded in the app).
  void openInBrowser(`https://www.openstreetmap.org/search?query=${encodeURIComponent(e.value.place)}`);
}

async function onRefresh(ev: RefresherCustomEvent): Promise<void> {
  await event.load();
  await ev.target.complete();
}
</script>

<template>
  <IonPage>
    <AppBar :title="de.events.eyebrow" back>
      <template #end><ShareButton v-if="e" :title="e.title" :url="e.url" /></template>
    </AppBar>
    <IonContent>
      <IonRefresher slot="fixed" @ion-refresh="onRefresh"><IonRefresherContent /></IonRefresher>
      <OfflineNotice v-if="event.stale.value" :updated-at="event.updatedAt.value" />

      <SkeletonRows v-if="event.loading.value" :count="3" :label="de.common.loading" />
      <StateBlock v-else-if="event.error.value && !e" :error="event.error.value" @retry="event.load()" />

      <article v-else-if="e">
        <img v-if="e.image" class="photo" :src="e.image" :alt="e.imageAlt" decoding="async" />
        <div v-else class="ph-split" role="img" :aria-label="de.events.noImage"><AppIcon name="users" /></div>
        <header class="article-head">
          <span class="eyebrow">{{ de.events.eyebrow }}</span>
          <h1>{{ e.title }}</h1>
        </header>
        <ul class="rows" role="list">
          <li>
            <div class="row">
              <AppIcon name="calendar" />
              <div class="row__main">
                <div class="row__title">{{ when }}</div>
              </div>
              <span v-if="e.today" class="bday-today">{{ de.events.today }}</span>
            </div>
          </li>
          <li v-if="e.time">
            <div class="row">
              <AppIcon name="clock" />
              <div class="row__main">
                <div class="row__title">{{ de.events.time(e.time) }}</div>
              </div>
            </div>
          </li>
          <li v-if="e.place">
            <button class="row row--btn" type="button" @click="openRoute">
              <AppIcon name="pin" />
              <div class="row__main">
                <div class="row__title">{{ e.place }}</div>
                <div class="row__meta">{{ de.events.openRoute }}</div>
              </div>
              <AppIcon name="external" size="sm" class="muted" />
            </button>
          </li>
        </ul>
        <ArticleBody v-if="e.html.trim()" :html="e.html" style="margin-top: var(--space-3)" />
      </article>
    </IonContent>
  </IonPage>
</template>

<style scoped>
.row--btn {
  width: 100%;
  text-align: left;
}
</style>

<script setup lang="ts">
import {
  IonContent,
  IonPage,
  IonRefresher,
  IonRefresherContent,
  onIonViewDidEnter,
  type RefresherCustomEvent,
} from '@ionic/vue';
import { computed, ref, watch } from 'vue';
import AppBar from '@/components/AppBar.vue';
import AppIcon from '@/components/AppIcon.vue';
import ArticleFeed from '@/components/ArticleFeed.vue';
import MatchWeekend from '@/components/MatchWeekend.vue';
import OfflineNotice from '@/components/OfflineNotice.vue';
import SkeletonRows from '@/components/SkeletonRows.vue';
import StateBlock from '@/components/StateBlock.vue';
import { askPermission } from '@/composables/usePush';
import { de } from '@/i18n/de';
import { useNewsStore } from '@/stores/news';

/**
 * Start screen (spec §4.13.8.7): Spielwochenende block + one chronological feed (lead story +
 * rows), 20 per page with infinite scroll (M-15), pull to refresh, offline from the cache.
 * Ionic keeps this page alive: coming back from an article keeps pages and scroll position.
 */
const news = useNewsStore();
const { feed, weekend } = news;
const content = ref<InstanceType<typeof IonContent> | null>(null);
let entered = false;

onIonViewDidEnter(() => {
  if (!entered) {
    entered = true;
    void news.refresh();
  } else {
    void weekend.load();
  }
});

// Push permission only after the first meaningful screen (not on cold start).
const stopAsk = watch(
  () => feed.items.length,
  (n) => {
    if (n > 0) {
      stopAsk();
      setTimeout(() => void askPermission(), 1500);
    }
  },
);

const showWeekend = computed(() => (weekend.data?.matches.length ?? 0) > 0);
const offline = computed(() => feed.stale || weekend.stale);

async function onRefresh(event: RefresherCustomEvent): Promise<void> {
  await news.refresh();
  await event.target.complete();
}

function toTop(): void {
  void content.value?.$el.scrollToTop(300);
}
</script>

<template>
  <IonPage>
    <AppBar brand>
      <template #end>
        <RouterLink class="icon-btn" :to="{ name: 'profile' }" :aria-label="de.a11y.profile"
          ><AppIcon name="bell"
        /></RouterLink>
      </template>
    </AppBar>
    <IonContent ref="content">
      <IonRefresher slot="fixed" @ion-refresh="onRefresh"><IonRefresherContent /></IonRefresher>
      <OfflineNotice v-if="offline" :updated-at="feed.updatedAt" />

      <MatchWeekend v-if="showWeekend && weekend.data" :weekend="weekend.data" />

      <SkeletonRows v-if="feed.loading && !feed.items.length" :count="6" :label="de.common.loading" />
      <StateBlock v-else-if="feed.error && !feed.items.length" :error="feed.error" @retry="news.refresh()" />
      <StateBlock v-else-if="feed.isEmpty" icon="news" :title="de.news.emptyTitle" :text="de.news.emptyText" />

      <ArticleFeed
        v-else
        :items="feed.items"
        :has-more="feed.hasMore"
        :more-error="feed.moreError"
        :offline="offline"
        :load-more="feed.loadMore"
        @to-top="toTop"
      />
    </IonContent>
  </IonPage>
</template>

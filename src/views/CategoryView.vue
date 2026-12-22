<script setup lang="ts">
import {
  IonContent,
  IonPage,
  IonRefresher,
  IonRefresherContent,
  onIonViewDidEnter,
  type RefresherCustomEvent,
} from '@ionic/vue';
import { computed, reactive, ref } from 'vue';
import { useRoute } from 'vue-router';
import AppBar from '@/components/AppBar.vue';
import ArticleFeed from '@/components/ArticleFeed.vue';
import FavouriteButton from '@/components/FavouriteButton.vue';
import OfflineNotice from '@/components/OfflineNotice.vue';
import SkeletonRows from '@/components/SkeletonRows.vue';
import StateBlock from '@/components/StateBlock.vue';
import { de } from '@/i18n/de';
import { useNavigationStore } from '@/stores/navigation';
import { createFeed } from '@/stores/news';

/** Kategorieliste from the app menu (spec §4.13.8.7): the news list of one category, same paging. */
const props = defineProps<{ id: string }>();
const route = useRoute();
const nav = useNavigationStore();
const menuId = computed(() => Number(route.query.m) || 0);
const entry = computed(() => (menuId.value ? nav.entriesById.get(menuId.value) : undefined));

const feed = reactive(createFeed(Number(props.id)));
const content = ref<InstanceType<typeof IonContent> | null>(null);
let entered = false;

// Ionic keeps the page alive: load once, later only by pull to refresh (keeps pages + scroll).
onIonViewDidEnter(() => {
  if (entered) return;
  entered = true;
  void feed.refresh();
});

const title = computed(
  () => entry.value?.heading || entry.value?.title || feed.items[0]?.category.title || de.news.title,
);

async function onRefresh(event: RefresherCustomEvent): Promise<void> {
  await feed.refresh();
  await event.target.complete();
}

function toTop(): void {
  void content.value?.$el.scrollToTop(300);
}
</script>

<template>
  <IonPage>
    <AppBar :title="title" :back="!menuId">
      <template #end><FavouriteButton v-if="menuId" :menu-id="menuId" /></template>
    </AppBar>
    <IonContent ref="content">
      <IonRefresher slot="fixed" @ion-refresh="onRefresh"><IonRefresherContent /></IonRefresher>
      <OfflineNotice v-if="feed.stale" :updated-at="feed.updatedAt" />

      <SkeletonRows v-if="feed.loading && !feed.items.length" :count="6" :label="de.common.loading" />
      <StateBlock v-else-if="feed.error && !feed.items.length" :error="feed.error" @retry="feed.refresh()" />
      <StateBlock v-else-if="feed.isEmpty" icon="news" :title="de.news.emptyTitle" :text="de.news.emptyCategory" />
      <ArticleFeed
        v-else
        :items="feed.items"
        :has-more="feed.hasMore"
        :more-error="feed.moreError"
        :offline="feed.stale"
        :load-more="feed.loadMore"
        @to-top="toTop"
      />
    </IonContent>
  </IonPage>
</template>

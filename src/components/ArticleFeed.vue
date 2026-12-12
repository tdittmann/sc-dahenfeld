<script setup lang="ts">
import { IonInfiniteScroll, IonInfiniteScrollContent, type InfiniteScrollCustomEvent } from '@ionic/vue';
import { computed } from 'vue';
import { de } from '@/i18n/de';
import type { ArticleSummary } from '@/models/article';
import type { ApiError } from '@/api/http';
import AppIcon from './AppIcon.vue';
import NewsLead from './NewsLead.vue';
import NewsRow from './NewsRow.vue';
import SkeletonRows from './SkeletonRows.vue';

/**
 * Article list of the news feed and of category lists (M-15): lead story + rows, next 20 by
 * infinite scroll, "Ältere Beiträge laden" after an error, end note with "nach oben".
 */
const props = defineProps<{
  items: ArticleSummary[];
  hasMore: boolean;
  moreError: ApiError | null;
  /** No paging while offline (cached first page only). */
  offline: boolean;
  loadMore: () => Promise<void>;
}>();
const emit = defineEmits<{ toTop: [] }>();

const lead = computed(() => props.items[0]);
const rest = computed(() => props.items.slice(1));

async function onInfinite(event: InfiniteScrollCustomEvent): Promise<void> {
  await props.loadMore();
  await event.target.complete();
}
</script>

<template>
  <template v-if="lead">
    <NewsLead :article="lead" />
    <ul class="rows" role="list" style="border-top: 0">
      <li v-for="a in rest" :key="a.id"><NewsRow :article="a" /></li>
    </ul>

    <IonInfiniteScroll :disabled="!hasMore || !!moreError || offline" threshold="400px" @ion-infinite="onInfinite">
      <IonInfiniteScrollContent>
        <SkeletonRows :count="1" />
        <p class="load-more__text">{{ de.news.loadingMore }}</p>
      </IonInfiniteScrollContent>
    </IonInfiniteScroll>

    <div v-if="moreError" class="load-more__end">
      <button class="btn btn--ghost" type="button" @click="loadMore()">
        <AppIcon name="refresh" />{{ de.news.loadMore }}
      </button>
    </div>
    <div v-else-if="!hasMore" class="load-more__end">
      <p>{{ de.news.end }}</p>
      <button class="link-more" type="button" @click="emit('toTop')">{{ de.common.toTop }}</button>
    </div>
  </template>
</template>

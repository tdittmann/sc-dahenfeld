<script setup lang="ts">
import {
  IonContent,
  IonPage,
  IonRefresher,
  IonRefresherContent,
  onIonViewWillEnter,
  type RefresherCustomEvent,
} from '@ionic/vue';
import { computed, watch } from 'vue';
import { useRoute } from 'vue-router';
import { fetchArticle, postArticleHit } from '@/api/articles';
import AppBar from '@/components/AppBar.vue';
import ArticleBody from '@/components/ArticleBody.vue';
import FavouriteButton from '@/components/FavouriteButton.vue';
import NewsRow from '@/components/NewsRow.vue';
import ShareButton from '@/components/ShareButton.vue';
import OfflineNotice from '@/components/OfflineNotice.vue';
import SkeletonRows from '@/components/SkeletonRows.vue';
import StateBlock from '@/components/StateBlock.vue';
import { useResource } from '@/composables/useResource';
import { de } from '@/i18n/de';
import type { Article } from '@/models/article';
import { useNavigationStore } from '@/stores/navigation';
import { formatDateTime } from '@/utils/dates';
import { sanitizeArticleHtml } from '@/utils/sanitize';

/**
 * Article detail and club pages (single-article menu entries, `?m=<menu id>`), also the target
 * of an article push. Counts one app view per opening. Club pages with a news module on the
 * website (e.g. Alte Herren) show its newest articles below the page.
 */
const props = defineProps<{ id: string }>();
const route = useRoute();
const nav = useNavigationStore();

const articleId = computed(() => Number(props.id));
const menuId = computed(() => Number(route.query.m) || 0);
const entry = computed(() => (menuId.value ? nav.entriesById.get(menuId.value) : undefined));

const article = useResource<Article>(
  (signal) => fetchArticle(articleId.value, signal),
  {
    cacheKey: `article:${props.id}`,
  },
  () => false,
);

let counted = false;
watch(article.data, (a) => {
  if (a && !counted && !article.stale.value) {
    counted = true;
    postArticleHit(a.id).catch(() => undefined);
  }
});

onIonViewWillEnter(() => void article.load());

const title = computed(() => entry.value?.heading || entry.value?.title || article.data.value?.category.title || '');

const LEAD = /^\s*<p class="page-lead">([\s\S]*?)<\/p>/;
/**
 * Club pages from the menu with a lead (PageFields "page-lead") get the website's red page head:
 * title + lead; the lead is taken out of the body.
 */
const hero = computed(() => {
  const html = article.data.value?.html ?? '';
  const match = entry.value ? LEAD.exec(html) : null;
  if (!match) return null;
  const body = html.slice(match[0].length);
  // Grey page: offer cards (Turnen) or a closing grey section (Mitglied werden, white above it).
  const split = body.includes('class="page-alt"');
  return { lead: sanitizeArticleHtml(match[1]!), body, split, alt: split || body.includes('class="page-offer"') };
});

async function onRefresh(event: RefresherCustomEvent): Promise<void> {
  await article.load();
  await event.target.complete();
}
</script>

<template>
  <IonPage>
    <AppBar :title="title" :back="!entry">
      <template #end>
        <FavouriteButton v-if="menuId" :menu-id="menuId" />
        <ShareButton v-else-if="article.data.value" :title="article.data.value.title" :url="article.data.value.url" />
      </template>
    </AppBar>
    <IonContent :class="{ 'page--alt': hero?.alt }">
      <IonRefresher slot="fixed" @ion-refresh="onRefresh"><IonRefresherContent /></IonRefresher>
      <OfflineNotice v-if="article.stale.value" :updated-at="article.updatedAt.value" />

      <SkeletonRows v-if="article.loading.value" :count="4" :label="de.common.loading" />
      <StateBlock
        v-else-if="article.error.value && !article.data.value"
        :error="article.error.value"
        @retry="article.load()"
      />

      <article v-else-if="article.data.value && hero">
        <header class="page-hero">
          <h1>{{ article.data.value.title }}</h1>
          <p v-html="hero.lead" />
        </header>
        <ArticleBody :class="['prose--page', { 'prose--split': hero.split }]" :html="hero.body" />
      </article>
      <article v-else-if="article.data.value">
        <header class="article-head">
          <span v-if="!entry" class="eyebrow">{{ article.data.value.category.title }}</span>
          <h1>{{ article.data.value.title }}</h1>
          <p v-if="!entry && article.data.value.date" class="meta">
            {{ formatDateTime(article.data.value.date) }} · {{ de.common.views(article.data.value.hits) }}
          </p>
        </header>
        <ArticleBody :html="article.data.value.html" />
      </article>

      <section v-if="article.data.value?.news" aria-labelledby="page-news">
        <div class="block-head">
          <h2 id="page-news">{{ article.data.value.news.title || de.news.title }}</h2>
        </div>
        <ul class="rows" role="list">
          <li v-for="a in article.data.value.news.items" :key="a.id"><NewsRow :article="a" /></li>
        </ul>
      </section>
    </IonContent>
  </IonPage>
</template>

<style scoped>
/* Website page head (template .page-hero): red block with a dark strip on the right. */
.page-hero {
  padding: var(--space-6) var(--space-4);
  background: linear-gradient(90deg, var(--color-primary-fill) 82%, var(--color-dark) 82%);
  color: #fff;
}
.page-hero h1 {
  font-size: 2.0325rem;
  line-height: 1.05;
  text-transform: uppercase;
  color: #fff;
}
.page-hero p {
  margin-top: var(--space-3);
  color: rgb(255 255 255 / 0.9);
  max-width: 34ch;
  line-height: 1.5;
}
/* Website text under the page head: bigger intro, uppercase headings (template .text--lead). */
.prose--page {
  padding-top: var(--space-5);
  padding-bottom: var(--space-6);
}
.prose--page :deep(> p:first-child) {
  font-size: 1.125rem;
  line-height: 1.5;
}
.prose--page :deep(> h2) {
  margin-top: var(--space-6);
  font-size: 1.645rem;
  text-transform: uppercase;
  letter-spacing: 0.01em;
}
/* White up to the closing grey section (.page-alt), grey below it. */
.prose--split {
  background: var(--color-surface);
}
/* Pages with offer cards: grey page like the website's offers section (white cards on it). */
.page--alt {
  --background: var(--color-surface-alt);
}
.prose--page :deep(> ul:not([class])) {
  padding-left: var(--space-5);
  list-style: none;
}
.prose--page :deep(> ul:not([class]) > li) {
  position: relative;
  padding-block: 2px;
}
.prose--page :deep(> ul:not([class]) > li::before) {
  content: '';
  position: absolute;
  left: calc(-1 * var(--space-5));
  top: 0.55em;
  width: 9px;
  height: 9px;
  background: var(--color-primary);
}
</style>

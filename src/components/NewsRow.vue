<script setup lang="ts">
import type { ArticleSummary } from '@/models/article';
import { formatNewsDate } from '@/utils/dates';
import AppIcon from './AppIcon.vue';

/** Newspaper row: category, title, date, 4:3 thumbnail (lazy) or split placeholder. */
defineProps<{ article: ArticleSummary }>();
</script>

<template>
  <RouterLink class="row" :to="{ name: 'article', params: { id: article.id } }">
    <div class="row__main">
      <span class="eyebrow">{{ article.category.title }}</span>
      <div class="row__title">{{ article.title }}</div>
      <div v-if="article.date" class="row__meta">{{ formatNewsDate(article.date) }}</div>
    </div>
    <img
      v-if="article.image"
      class="thumb"
      :src="article.image"
      alt=""
      width="88"
      height="66"
      loading="lazy"
      decoding="async"
    />
    <div v-else class="thumb ph-split" aria-hidden="true"><AppIcon name="news" /></div>
  </RouterLink>
</template>

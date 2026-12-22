<script setup lang="ts">
import { de } from '@/i18n/de';
import type { ArticleSummary } from '@/models/article';
import { formatNewsDate } from '@/utils/dates';
import AppIcon from './AppIcon.vue';

/** Lead story of the feed: 16:9 image (or the split placeholder) + headline. */
defineProps<{ article: ArticleSummary }>();
</script>

<template>
  <RouterLink class="lead" :to="{ name: 'article', params: { id: article.id } }">
    <img
      v-if="article.image"
      class="photo"
      :src="article.image"
      :alt="article.imageAlt"
      loading="lazy"
      decoding="async"
    />
    <div v-else class="ph-split" role="img" :aria-label="de.a11y.noImage"><AppIcon name="ball" /></div>
    <div class="lead__body">
      <span class="eyebrow">{{ article.category.title }}</span>
      <h2 class="lead__title">{{ article.title }}</h2>
      <p v-if="article.date" class="lead__meta">{{ formatNewsDate(article.date) }}</p>
    </div>
  </RouterLink>
</template>

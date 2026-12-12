<script setup lang="ts">
import { de } from '@/i18n/de';
import { share } from '@/native/platform';
import AppIcon from './AppIcon.vue';

/** Share button of the app bar (articles, events): the website URL via the system share sheet. */
const props = defineProps<{ title: string; url: string }>();
</script>

<template>
  <button
    v-if="props.url"
    class="icon-btn"
    type="button"
    :aria-label="de.a11y.share"
    @click="share(props.title, props.url)"
  >
    <AppIcon name="share" />
  </button>
</template>

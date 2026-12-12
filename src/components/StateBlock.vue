<script setup lang="ts">
import { computed } from 'vue';
import type { ApiError } from '@/api/http';
import { de } from '@/i18n/de';
import AppIcon from './AppIcon.vue';

/** Empty / error state (design-tokens §6.3 `.state`). With an error: matching text + retry. */
const props = defineProps<{ error?: ApiError | null; title?: string; text?: string; icon?: string }>();
const emit = defineEmits<{ retry: [] }>();

const view = computed(() => {
  const e = props.error;
  if (!e) return { icon: props.icon ?? 'news', title: props.title ?? '', text: props.text ?? '' };
  if (e.kind === 'offline') return { icon: 'wifi-off', title: de.states.offlineTitle, text: de.states.offlineText };
  if (e.isNotFound) return { icon: 'search', title: de.states.notFoundTitle, text: de.states.notFoundText };
  if (e.isRateLimited) return { icon: 'clock', title: de.states.errorTitle, text: de.states.rateLimited(e.retryAfter) };
  if (e.kind === 'timeout') return { icon: 'clock', title: de.states.errorTitle, text: de.states.timeoutText };
  return { icon: 'info', title: de.states.errorTitle, text: de.states.errorText };
});
</script>

<template>
  <div class="state" :role="props.error ? 'alert' : undefined">
    <AppIcon :name="view.icon" />
    <h2>{{ view.title }}</h2>
    <p v-if="view.text">{{ view.text }}</p>
    <button v-if="props.error && !props.error.isNotFound" class="btn btn--ghost" type="button" @click="emit('retry')">
      <AppIcon name="refresh" />{{ de.common.retry }}
    </button>
  </div>
</template>

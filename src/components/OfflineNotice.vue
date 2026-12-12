<script setup lang="ts">
import { computed } from 'vue';
import { de } from '@/i18n/de';
import { formatDateTime } from '@/utils/dates';
import AppIcon from './AppIcon.vue';

/** "Offline – zuletzt aktualisiert …" above cached data (spec §4.13.8.7 States). */
const props = defineProps<{ updatedAt: number | null }>();
const text = computed(() => de.states.offline(props.updatedAt ? formatDateTime(new Date(props.updatedAt)) : ''));
</script>

<template>
  <div class="notice notice--offline" role="status"><AppIcon name="wifi-off" />{{ text }}</div>
</template>

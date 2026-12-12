<script setup lang="ts">
import { computed } from 'vue';
import { de } from '@/i18n/de';
import { formatDate } from '@/utils/dates';
import AppIcon from './AppIcon.vue';

/** "Nur für Administratoren · Stand 12.12.2026" on every admin page. */
const props = defineProps<{ loadedAt: number | null }>();
const date = computed(() => (props.loadedAt ? formatDate(new Date(props.loadedAt)) : ''));
</script>

<template>
  <div class="admin-badge"><AppIcon name="lock" />{{ de.admin.badge(date) }}</div>
</template>

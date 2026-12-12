<script setup lang="ts">
import { computed } from 'vue';
import { de } from '@/i18n/de';
import type { Outcome } from '@/models/match';

/** Last results as S/U/N chips, oldest first, with one sentence for screen readers. */
const props = defineProps<{ form: Outcome[] }>();
const label = computed(() => de.teams.form(props.form.map((o) => de.weekend.outcome[o] ?? o)));
</script>

<template>
  <span v-if="form.length" class="form-row" role="img" :aria-label="label">
    <span
      v-for="(o, i) in form"
      :key="i"
      :class="['result-chip', o !== 'S' && `result-chip--${o.toLowerCase()}`]"
      aria-hidden="true"
      >{{ o }}</span
    >
  </span>
</template>

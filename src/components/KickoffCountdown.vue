<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { de } from '@/i18n/de';

/** Days / hours / minutes until kick-off (website team page "Nächstes Spiel"); hidden once started. */
const props = defineProps<{ date: string }>();

const now = ref(Date.now());
let timer: ReturnType<typeof setInterval> | undefined;
onMounted(() => (timer = setInterval(() => (now.value = Date.now()), 30_000)));
onBeforeUnmount(() => clearInterval(timer));

const parts = computed(() => {
  const ms = Date.parse(props.date) - now.value;
  if (!(ms > 0)) return null;
  const min = Math.floor(ms / 60_000);
  return { d: Math.floor(min / 1440), h: Math.floor((min % 1440) / 60), m: min % 60 };
});
</script>

<template>
  <div v-if="parts" class="countdown" role="timer" :aria-label="de.match.countdown">
    <div v-for="k in ['d', 'h', 'm'] as const" :key="k">
      <b>{{ parts[k] }}</b><span>{{ de.match.countdownUnits[k] }}</span>
    </div>
  </div>
</template>

<style scoped>
.countdown {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: var(--space-2);
  margin-top: var(--space-3);
}
.countdown > div {
  padding: var(--space-2);
  text-align: center;
  background: var(--color-surface-alt);
}
.countdown b {
  display: block;
  font-family: var(--font-display);
  font-size: 1.5rem;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}
.countdown span {
  font-family: var(--font-display);
  font-weight: 600;
  font-size: var(--fs-xs);
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--color-ink-muted);
}
</style>

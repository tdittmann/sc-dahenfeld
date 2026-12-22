<script setup lang="ts">
import { computed } from 'vue';
import { de } from '@/i18n/de';
import type { CalendarItem } from '@/models/calendar';
import { monthGrid } from '@/utils/calendar';
import { formatDate, weekday } from '@/utils/dates';

/** Month grid (Mon–Sun) with dots: red = match, grey = event (design-tokens §6.3 `.cal`). */
const props = defineProps<{ month: string; byDay: Map<string, CalendarItem[]>; selected: string; today: string }>();
const emit = defineEmits<{ select: [day: string] }>();

const days = computed(() =>
  monthGrid(props.month).map((d) => {
    const items = props.byDay.get(d.day) ?? [];
    const matches = items.filter((i) => i.kind === 'match').length;
    const events = items.length - matches;
    const date = new Date(`${d.day}T12:00:00Z`);
    return {
      ...d,
      matches,
      events,
      label: de.calendar.dayLabel(`${weekday(date)}, ${formatDate(date)}`, matches, events),
    };
  }),
);
</script>

<template>
  <div class="cal" role="group">
    <span v-for="w in de.calendar.weekdays" :key="w" class="cal__dow" aria-hidden="true">{{ w }}</span>
    <button
      v-for="d in days"
      :key="d.day"
      type="button"
      :class="['cal__day', { 'is-out': !d.inMonth, 'is-today': d.day === today, 'is-sel': d.day === selected }]"
      :data-m="d.matches ? '' : undefined"
      :data-e="d.events ? '' : undefined"
      :aria-pressed="d.day === selected"
      :aria-label="d.label"
      :aria-current="d.day === today ? 'date' : undefined"
      @click="emit('select', d.day)"
    >
      {{ d.num }}
    </button>
  </div>
</template>

<style scoped>
.cal__day {
  width: 100%;
  color: inherit;
}
</style>

<script setup lang="ts">
import { computed } from 'vue';
import { de } from '@/i18n/de';
import type { EventSummary } from '@/models/event';
import { dateBlock, dayDate, formatDayMonth, weekday } from '@/utils/dates';
import AppIcon from './AppIcon.vue';

/** Event row: date block, title, "So · 17:00 Uhr · Ort" (+ "bis …"), "Heute" badge while running. */
const props = defineProps<{ event: EventSummary }>();

const block = computed(() => dateBlock(dayDate(props.event.date)));
const meta = computed(() => {
  const e = props.event;
  return [
    weekday(dayDate(e.date)),
    e.time ? de.events.time(e.time) : '',
    e.place,
    e.endDate ? de.events.until(formatDayMonth(dayDate(e.endDate))) : '',
  ]
    .filter(Boolean)
    .join(' · ');
});
</script>

<template>
  <RouterLink class="row" :to="{ name: 'event', params: { id: event.id } }">
    <div class="date-blk">
      <b>{{ block.day }}</b><span>{{ block.month }}</span>
    </div>
    <div class="row__main">
      <div class="row__title">{{ event.title }}</div>
      <div class="row__meta">{{ meta }}</div>
    </div>
    <span v-if="event.today" class="bday-today">{{ de.events.today }}</span>
    <AppIcon v-else name="chevron" class="row__chev" />
  </RouterLink>
</template>

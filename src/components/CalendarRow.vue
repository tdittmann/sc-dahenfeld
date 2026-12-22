<script setup lang="ts">
import { computed } from 'vue';
import type { RouteLocationRaw } from 'vue-router';
import { de } from '@/i18n/de';
import type { CalendarItem } from '@/models/calendar';
import { clubDay, formatDayMonth, formatTime } from '@/utils/dates';
import { isHome, scoreText } from '@/utils/match';
import AppIcon from './AppIcon.vue';

/** One entry of the selected day: match (team tag, pairing, Heim/Auswärts · competition) or event. */
const props = defineProps<{ item: CalendarItem; day: string }>();

const startsToday = computed(() => clubDay(props.item.date) === props.day);
const time = computed(() => (props.item.hasTime && startsToday.value ? formatTime(props.item.date) : ''));

const to = computed<RouteLocationRaw>(() =>
  props.item.kind === 'match'
    ? { name: 'match', params: { id: props.item.match.id } }
    : { name: 'event', params: { id: props.item.event.id } },
);

const meta = computed(() => {
  const i = props.item;
  if (i.kind === 'match') {
    const m = i.match;
    return [isHome(m) ? de.weekend.homeLong : de.weekend.awayLong, m.competition].filter(Boolean).join(' · ');
  }
  const until = i.event.endDate ? de.calendar.until(formatDayMonth(`${i.event.endDate}T12:00:00Z`)) : '';
  return [i.event.place, until].filter(Boolean).join(' · ');
});
</script>

<template>
  <RouterLink class="row" :to="to">
    <div class="date-blk">
      <template v-if="time"
        ><b>{{ time }}</b
        ><span>{{ de.calendar.timeUnit }}</span></template
      >
      <template v-else
        ><b>{{ de.calendar.noTime }}</b
        ><span>{{ item.kind === 'event' ? de.calendar.allDay : '' }}</span></template
      >
    </div>
    <div class="row__main">
      <template v-if="item.kind === 'match'">
        <span class="tag">{{ item.match.team?.label }}</span>
        <div class="row__title">{{ item.match.home.name }} – {{ item.match.away.name }}</div>
      </template>
      <template v-else>
        <span class="tag tag--soft">{{ de.calendar.event }}</span>
        <div class="row__title">{{ item.event.title }}</div>
      </template>
      <div v-if="meta" class="row__meta">{{ meta }}</div>
    </div>
    <div v-if="item.kind === 'match' && item.match.status === 'finished'" class="row__end">
      <span class="score">{{ scoreText(item.match) }}</span>
      <span
        v-if="item.match.outcome"
        :class="['result-chip', `result-chip--${item.match.outcome.toLowerCase()}`]"
        :aria-label="de.weekend.outcome[item.match.outcome]"
        >{{ item.match.outcome }}</span
      >
    </div>
    <div v-else-if="item.kind === 'match' && item.match.status !== 'scheduled'" class="row__end">
      {{ de.match.status[item.match.status] }}
    </div>
    <AppIcon v-else name="chevron" class="row__chev" />
  </RouterLink>
</template>

<style scoped>
.row__end {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}
</style>

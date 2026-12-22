<script setup lang="ts">
import { computed } from 'vue';
import { de } from '@/i18n/de';
import type { Match } from '@/models/match';
import { dateBlock, formatTime, weekday } from '@/utils/dates';
import { isHome, opponent, scoreText } from '@/utils/match';
import AppIcon from './AppIcon.vue';

/** Match of a team: date block, opponent, "So · 14:30 Uhr · Heim", score + S/U/N or status. */
const props = defineProps<{ match: Match }>();

const block = computed(() => (props.match.date ? dateBlock(props.match.date) : { day: '', month: '' }));
const meta = computed(() => {
  const m = props.match;
  return [
    m.date ? weekday(m.date) : '',
    m.date && m.hasTime && m.status === 'scheduled' ? `${formatTime(m.date)} Uhr` : '',
    isHome(m) ? de.weekend.homeLong : de.weekend.awayLong,
  ]
    .filter(Boolean)
    .join(' · ');
});
</script>

<template>
  <RouterLink class="row" :to="{ name: 'match', params: { id: match.id } }">
    <div class="date-blk">
      <b>{{ block.day }}</b><span>{{ block.month }}</span>
    </div>
    <div class="row__main">
      <div class="row__title">{{ opponent(match) }}</div>
      <div class="row__meta">{{ meta }}</div>
    </div>
    <template v-if="match.status === 'finished'">
      <span class="score">{{ scoreText(match) }}</span>
      <span
        v-if="match.outcome"
        :class="['result-chip', match.outcome !== 'S' && `result-chip--${match.outcome.toLowerCase()}`]"
        :aria-label="de.weekend.outcome[match.outcome]"
        >{{ match.outcome }}</span
      >
    </template>
    <span v-else-if="match.status !== 'scheduled'" class="row__end">{{ de.match.status[match.status] }}</span>
    <AppIcon v-else name="chevron" class="row__chev" />
  </RouterLink>
</template>

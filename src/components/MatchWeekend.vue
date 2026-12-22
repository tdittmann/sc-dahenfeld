<script setup lang="ts">
import { computed } from 'vue';
import { de } from '@/i18n/de';
import type { Match, MatchWeekend } from '@/models/match';
import { formatTime, spansSeveralDays, weekday, weekendLabel } from '@/utils/dates';
import { isHome, opponent, scoreText } from '@/utils/match';
import AppIcon from './AppIcon.vue';

/**
 * Spielwochenende block on the start screen (M-13): one compact line per match of the app teams,
 * sorted by kick-off. Hidden by the parent when there is no upcoming match.
 */
const props = defineProps<{ weekend: MatchWeekend }>();

const dates = computed(() => props.weekend.matches.map((m) => m.date ?? ''));
const label = computed(() => weekendLabel(dates.value));
const severalDays = computed(() => spansSeveralDays(dates.value));

const score = scoreText;

/** Left column: time → "Läuft" → "Ergebnis folgt" → score. */
function when(m: Match): { text: string; state: boolean } {
  switch (m.status) {
    case 'finished':
      return { text: score(m), state: false };
    case 'live':
      return { text: de.weekend.live, state: true };
    case 'pending':
      return { text: de.weekend.pending, state: true };
    case 'cancelled':
      return { text: de.weekend.cancelled, state: true };
    default:
      return { text: m.date && m.hasTime ? formatTime(m.date) : '–', state: false };
  }
}

/** Full sentence for screen readers (team, time, Heim/Auswärts, opponent, result). */
function rowLabel(m: Match): string {
  const team = m.team?.label ?? '';
  const time = m.date && m.hasTime ? `${weekday(m.date)} ${formatTime(m.date)} Uhr` : m.date ? weekday(m.date) : '';
  const state =
    m.status === 'finished'
      ? `Ergebnis ${score(m)}${m.outcome ? `, ${de.weekend.outcome[m.outcome]}` : ''}`
      : m.status === 'scheduled'
        ? ''
        : when(m).text;
  return de.weekend.rowLabel(team, time, isHome(m) ? de.weekend.homeLong : de.weekend.awayLong, opponent(m), state);
}
</script>

<template>
  <section class="mw" aria-labelledby="mw-h">
    <div class="mw__head">
      <h2 id="mw-h" class="mw__label">{{ de.weekend.heading(label) }}</h2>
      <RouterLink :to="{ name: 'calendar', query: weekend.from ? { date: weekend.from } : {} }">
        {{ de.weekend.schedule }}<AppIcon name="arrow" />
      </RouterLink>
    </div>
    <ul class="mw__list" role="list">
      <li v-for="m in weekend.matches" :key="m.id">
        <RouterLink class="mw__row" :to="{ name: 'match', params: { id: m.id } }" :aria-label="rowLabel(m)">
          <span :class="['mw__when', { 'mw__when--state': when(m).state }]">
            <small v-if="severalDays && m.date" class="mw__day">{{ weekday(m.date) }}</small>{{ when(m).text }}
          </span>
          <span class="mw__team">{{ m.team?.badge || m.team?.label }}</span>
          <span class="mw__opp">
            {{ opponent(m) }} <span class="mw__ha">{{ isHome(m) ? de.weekend.home : de.weekend.away }}</span>
          </span>
          <span class="mw__end">
            <span
              v-if="m.status === 'finished' && m.outcome"
              :class="['result-chip', `result-chip--${m.outcome.toLowerCase()}`]"
            >
              {{ m.outcome }}
            </span>
          </span>
        </RouterLink>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.mw__day {
  display: block;
  font-size: 0.6875rem;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--color-on-dark-muted);
}
</style>

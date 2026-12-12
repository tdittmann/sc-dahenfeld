<script setup lang="ts">
import { computed } from 'vue';
import { de } from '@/i18n/de';
import type { MatchDetail, MatchEvent } from '@/models/match';
import { runningScores } from '@/utils/match';
import AppIcon from './AppIcon.vue';
import { personRoute } from '@/utils/personRoute';

/** Spielverlauf: goals with running score, cards, substitutions (design-tokens `.timeline-ev`). */
const props = defineProps<{ match: MatchDetail }>();

const scores = computed(() => runningScores(props.match.events));
const ownSide = (e: MatchEvent) =>
  e.side === 'home' ? props.match.home.own : e.side === 'away' ? props.match.away.own : false;

function label(e: MatchEvent): { name: string; text: string } {
  const name = e.player?.name ?? '';
  switch (e.type) {
    case 'goal':
      return {
        name,
        text: name
          ? (scores.value.get(e) ?? '')
          : `${ownSide(e) ? de.match.goal : de.match.goalAgainst} ${scores.value.get(e) ?? ''}`,
      };
    case 'substitution':
      return {
        name,
        text: [de.match.substitution, e.replaced ? de.match.subFor(e.replaced.name) : ''].filter(Boolean).join(' '),
      };
    default:
      return { name, text: de.match[e.type] };
  }
}
</script>

<template>
  <div class="timeline">
    <div v-for="(e, i) in match.events" :key="i" class="timeline-ev">
      <span class="min">{{ e.minute !== null ? de.match.minute(e.minute) : '' }}</span>
      <span :class="{ muted: !ownSide(e) }">
        <template v-if="e.player">
          <RouterLink :to="personRoute(e.player.id, props.match.projectId)"
            ><b>{{ label(e).name }}</b></RouterLink
          >{{ ' ' }}</template
        ><span :class="['small', { muted: !!e.player }]">{{ label(e).text }}</span>
      </span>
      <AppIcon v-if="e.type === 'goal'" name="ball" size="sm" :class="{ muted: !ownSide(e) }" />
      <AppIcon v-else-if="e.type === 'substitution'" name="repeat" size="sm" class="muted" />
      <span v-else :class="['card', `card--${e.type}`]" aria-hidden="true" />
    </div>
  </div>
</template>

<style scoped>
.timeline {
  border-top: 1px solid var(--color-border);
}
.timeline-ev a {
  color: inherit;
  text-decoration: none;
}
.card {
  display: block;
  width: 12px;
  height: 16px;
  border-radius: 1px;
}
.card--yellow {
  background: var(--color-card-yellow);
}
.card--red {
  background: var(--color-card-red);
}
.card--yellowred {
  background: linear-gradient(135deg, var(--color-card-yellow) 50%, var(--color-card-red) 50%);
}
</style>

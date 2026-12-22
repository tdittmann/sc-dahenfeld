<script setup lang="ts">
import {
  IonContent,
  IonPage,
  IonRefresher,
  IonRefresherContent,
  onIonViewWillEnter,
  type RefresherCustomEvent,
} from '@ionic/vue';
import { computed, ref } from 'vue';
import { fetchMatch } from '@/api/matches';
import AppBar from '@/components/AppBar.vue';
import AppIcon from '@/components/AppIcon.vue';
import FormChips from '@/components/FormChips.vue';
import MatchTimeline from '@/components/MatchTimeline.vue';
import OfflineNotice from '@/components/OfflineNotice.vue';
import SkeletonRows from '@/components/SkeletonRows.vue';
import StateBlock from '@/components/StateBlock.vue';
import { useViewerResource } from '@/composables/useViewerResource';
import { de } from '@/i18n/de';
import type { Duel, MatchDetail } from '@/models/match';
import { openInBrowser } from '@/native/platform';
import { formatDateTime, formatDate, formatTime, weekday } from '@/utils/dates';
import { isHome, scoreText } from '@/utils/match';
import { personRoute } from '@/utils/personRoute';

/**
 * Spiel-Detail (spec §4.13.8.7): score box with club logos, date, venue, report, Spielverlauf and
 * the lineup of the own team; before kick-off the preview of the website match page (Form &
 * Tabelle, Direkter Vergleich). Also the target of a matchday push with one match.
 */
const props = defineProps<{ id: string }>();

const match = useViewerResource<MatchDetail>(
  (signal, headers) => fetchMatch(Number(props.id), signal, headers),
  `match:${props.id}`,
  () => false,
);
onIonViewWillEnter(() => void match.load());

const m = computed(() => match.data.value);
const meta = computed(() => {
  const x = m.value;
  if (!x) return '';
  return [x.competition, x.matchday ? de.match.matchday(x.matchday) : x.round].filter(Boolean).join(' · ');
});
const when = computed(() => {
  const x = m.value;
  if (!x?.date) return '';
  return x.hasTime ? formatDateTime(x.date) : `${weekday(x.date)}, ${formatDate(x.date)}`;
});
const venueLine = computed(() => {
  const v = m.value?.venue;
  return v ? [v.address, [v.zip, v.city].filter(Boolean).join(' ')].filter(Boolean).join(', ') : '';
});
const ownLineup = computed(() => {
  const x = m.value;
  if (!x) return null;
  const home = isHome(x);
  const players = home ? x.lineup.home : x.lineup.away;
  return players.length ? { team: x.team?.label ?? (home ? x.home.name : x.away.name), players } : null;
});
const center = computed(() => {
  const x = m.value;
  if (!x) return '';
  if (x.status === 'finished') return scoreText(x);
  if (x.status === 'scheduled' && x.date && x.hasTime) return formatTime(x.date);
  return de.match.noScore;
});

/** Form & Tabelle: both sides in home/away order. */
const formSides = computed(() => {
  const x = m.value;
  if (!x?.form) return [];
  return [
    { name: x.home.name, form: x.form.home },
    { name: x.away.name, form: x.form.away },
  ].filter((s) => s.form);
});
const h2h = computed(() => m.value?.h2h ?? null);
const opponentName = computed(() => {
  const x = m.value;
  return x ? (isHome(x) ? x.away.name : x.home.name) : '';
});
const highlights = computed(() => {
  const h = h2h.value;
  if (!h) return [];
  const list: { label: string; duel: Duel | null }[] = [
    { label: de.match.h2hBest, duel: h.best },
    { label: de.match.h2hWorst, duel: h.worst },
  ];
  return list.filter((x): x is { label: string; duel: Duel } => x.duel !== null);
});
const showAllDuels = ref(false);
const duels = computed(() => {
  const list = h2h.value?.duels ?? [];
  return showAllDuels.value ? list : list.slice(0, 5);
});
const duelMeta = (d: { date: string | null; season: string; home: boolean }) =>
  [d.date ? formatDate(d.date) : '', d.season, d.home ? de.match.homeGame : de.match.awayGame]
    .filter(Boolean)
    .join(' · ');
const chip = (o: string) => ['result-chip', o !== 'S' && `result-chip--${o.toLowerCase()}`];
const ppg = (n: number) => n.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function openRoute(): void {
  const v = m.value?.venue;
  if (!v) return;
  // Opened by the user's tap only (no map is loaded in the app).
  const q = encodeURIComponent([v.name, v.address, v.zip, v.city].filter(Boolean).join(', '));
  void openInBrowser(`https://www.openstreetmap.org/search?query=${q}`);
}

async function onRefresh(event: RefresherCustomEvent): Promise<void> {
  await match.load();
  await event.target.complete();
}
</script>

<template>
  <IonPage>
    <AppBar :title="de.match.title" back />
    <IonContent>
      <IonRefresher slot="fixed" @ion-refresh="onRefresh"><IonRefresherContent /></IonRefresher>
      <OfflineNotice v-if="match.stale.value" :updated-at="match.updatedAt.value" />

      <SkeletonRows v-if="match.loading.value" :count="4" :label="de.common.loading" />
      <StateBlock v-else-if="match.error.value && !m" :error="match.error.value" @retry="match.load()" />

      <template v-else-if="m">
        <div class="score-box" style="margin-top: var(--space-4)">
          <span class="score-box__team">
            <img v-if="m.home.logo" class="score-box__logo" :src="m.home.logo" alt="" decoding="async" />
            {{ m.home.name }}
          </span>
          <span class="score-box__score" :aria-label="m.status === 'finished' ? scoreText(m) : undefined">{{
            center
          }}</span>
          <span class="score-box__team">
            <img v-if="m.away.logo" class="score-box__logo" :src="m.away.logo" alt="" decoding="async" />
            {{ m.away.name }}
          </span>
          <span class="score-box__meta">
            {{ meta }}<template v-if="de.match.status[m.status]"> · {{ de.match.status[m.status] }}</template>
          </span>
        </div>

        <ul class="rows" role="list" style="margin-top: var(--space-3)">
          <li v-if="when">
            <div class="row">
              <AppIcon name="calendar" />
              <div class="row__main">
                <div class="row__title">{{ when }}</div>
              </div>
            </div>
          </li>
          <li v-if="m.venue">
            <button class="row row--btn" type="button" @click="openRoute">
              <AppIcon name="pin" />
              <div class="row__main">
                <div class="row__title">{{ m.venue.name }}</div>
                <div class="row__meta">{{ venueLine ? `${venueLine} · ` : '' }}{{ de.match.openRoute }}</div>
              </div>
              <AppIcon name="external" size="sm" class="muted" />
            </button>
          </li>
          <li v-if="m.reportArticleId">
            <RouterLink class="row" :to="{ name: 'article', params: { id: m.reportArticleId } }">
              <AppIcon name="news" />
              <div class="row__main">
                <div class="row__title">{{ de.match.report }}</div>
              </div>
              <AppIcon name="chevron" class="row__chev" />
            </RouterLink>
          </li>
        </ul>

        <template v-if="m.events.length">
          <div class="block-head">
            <h2>{{ de.match.timeline }}</h2>
          </div>
          <MatchTimeline :match="m" />
        </template>

        <template v-if="ownLineup">
          <div class="block-head">
            <h2>{{ de.match.lineup(ownLineup.team) }}</h2>
          </div>
          <ul class="rows" role="list">
            <li v-for="p in ownLineup.players" :key="p.id">
              <RouterLink class="row" :to="personRoute(p.id, m.projectId)">
                <span class="num-badge">{{ p.jerseyNumber ?? '' }}</span>
                <div class="row__main">
                  <div class="row__title">
                    {{ p.name
                    }}<span v-if="p.captain" class="tag" style="margin-left: 6px" :title="de.match.captain">C</span>
                  </div>
                  <div v-if="p.position" class="row__meta">{{ p.position }}</div>
                </div>
                <AppIcon name="chevron" class="row__chev" />
              </RouterLink>
            </li>
          </ul>
        </template>

        <template v-if="formSides.length">
          <div class="block-head">
            <h2>{{ de.match.form }}</h2>
          </div>
          <ul class="rows" role="list">
            <li v-for="side in formSides" :key="side.name">
              <div class="row">
                <span class="form-rank">
                  {{ de.match.formRank(side.form!.rank) }}<small>{{ de.match.formRankLabel }}</small>
                </span>
                <div class="row__main">
                  <div class="row__title">{{ side.name }}</div>
                  <div class="row__meta">{{ de.match.formPoints(side.form!.points, side.form!.played) }}</div>
                </div>
                <FormChips :form="side.form!.form" />
              </div>
            </li>
          </ul>
          <p class="data-note">{{ de.match.formNote }}</p>
        </template>

        <template v-if="h2h">
          <div class="block-head">
            <div>
              <span v-if="m.team" class="eyebrow">{{ de.match.h2hEyebrow(m.team.label) }}</span>
              <h2>{{ de.match.h2h }}</h2>
            </div>
          </div>
          <p v-if="!h2h.count" class="data-note">{{ de.match.h2hFirst(opponentName) }}</p>
          <template v-else>
            <div class="kpis">
              <div>
                <b>{{ h2h.count }}</b><span>{{ de.match.h2hGames }}</span>
              </div>
              <div>
                <b>{{ h2h.won }}–{{ h2h.draw }}–{{ h2h.lost }}</b
                ><span>{{ de.match.h2hRecord }}</span>
              </div>
              <div>
                <b>{{ h2h.goalsFor }}:{{ h2h.goalsAgainst }}</b
                ><span>{{ de.match.h2hGoals }}</span>
              </div>
              <div>
                <b>{{ ppg(h2h.pointsPerGame) }}</b><span>{{ de.match.h2hPpg }}</span>
              </div>
            </div>
            <ul v-if="m.status !== 'finished' && highlights.length" class="rows" role="list">
              <li v-for="h in highlights" :key="h.label">
                <RouterLink class="row" :to="{ name: 'match', params: { id: h.duel.id } }">
                  <div class="row__main">
                    <div class="row__meta">{{ h.label }}</div>
                    <div class="row__title">{{ duelMeta(h.duel) }}</div>
                  </div>
                  <span class="score">{{ h.duel.goalsFor }}:{{ h.duel.goalsAgainst }}</span>
                  <span :class="chip(h.duel.outcome)" :aria-label="de.weekend.outcome[h.duel.outcome]">{{
                    h.duel.outcome
                  }}</span>
                </RouterLink>
              </li>
            </ul>
            <div class="block-head">
              <h2 class="sub-head">{{ h2h.count > 5 ? de.match.h2hLast5 : de.match.h2hAll }}</h2>
            </div>
            <ul class="rows" role="list">
              <li v-for="d in duels" :key="d.id">
                <RouterLink class="row" :to="{ name: 'match', params: { id: d.id } }">
                  <div class="row__main">
                    <div class="row__title">{{ d.date ? formatDate(d.date) : d.season }}</div>
                    <div class="row__meta">{{ d.season }} · {{ d.home ? de.match.homeGame : de.match.awayGame }}</div>
                  </div>
                  <span class="score">{{ d.goalsFor }}:{{ d.goalsAgainst }}</span>
                  <span :class="chip(d.outcome)" :aria-label="de.weekend.outcome[d.outcome]">{{ d.outcome }}</span>
                </RouterLink>
              </li>
            </ul>
            <button
              v-if="h2h.count > 5"
              class="rank-more"
              type="button"
              :aria-expanded="showAllDuels"
              @click="showAllDuels = !showAllDuels"
            >
              {{ showAllDuels ? de.match.h2hShowLess : de.match.h2hShowAll(h2h.count) }}
            </button>
            <p class="data-note">{{ de.match.h2hNote }}</p>
          </template>
        </template>

        <p v-if="m.status === 'finished'" class="data-note">{{ de.match.dataNote }}</p>
      </template>
    </IonContent>
  </IonPage>
</template>

<style scoped>
.row--btn {
  width: 100%;
  text-align: left;
}
.score-box__team {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-2);
}
.score-box__logo {
  width: 48px;
  height: 48px;
  object-fit: contain;
}
.form-rank {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 2.75rem;
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 1.5rem;
  line-height: 1;
}
.form-rank small {
  font-size: var(--fs-xs);
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--color-ink-muted);
}
.rank-more {
  width: 100%;
  text-align: left;
  color: var(--color-primary);
}
.kpis b {
  font-size: 1.5rem;
}
.block-head .sub-head {
  font-size: 1rem;
}
</style>

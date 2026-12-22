<script setup lang="ts">
import {
  IonContent,
  IonPage,
  IonRefresher,
  IonRefresherContent,
  onIonViewWillEnter,
  type RefresherCustomEvent,
} from '@ionic/vue';
import { computed, getCurrentScope, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { fetchRanking, fetchSquad, fetchTeam, fetchTeamMatches, fetchTeamStats } from '@/api/teams';
import AppBar from '@/components/AppBar.vue';
import AppIcon from '@/components/AppIcon.vue';
import FavouriteButton from '@/components/FavouriteButton.vue';
import FormChips from '@/components/FormChips.vue';
import KickoffCountdown from '@/components/KickoffCountdown.vue';
import NewsRow from '@/components/NewsRow.vue';
import OfflineNotice from '@/components/OfflineNotice.vue';
import SkeletonRows from '@/components/SkeletonRows.vue';
import StateBlock from '@/components/StateBlock.vue';
import TeamMatchRow from '@/components/TeamMatchRow.vue';
import { useResource, type Resource } from '@/composables/useResource';
import { useViewerResource } from '@/composables/useViewerResource';
import { de } from '@/i18n/de';
import type { Match } from '@/models/match';
import type { Ranking, Squad, TeamDetail, TeamMatches, TeamStats } from '@/models/team';
import { openInBrowser } from '@/native/platform';
import { useNavigationStore } from '@/stores/navigation';
import { formatDate, formatTime, weekday } from '@/utils/dates';
import { isHome, scoreText } from '@/utils/match';
import { groupByPosition, initials, splitMatches } from '@/utils/team';
import { personRoute } from '@/utils/personRoute';

/**
 * Team page like the website team page (spec §4.3, §4.13.8.7): Übersicht · Tabelle · Spielplan ·
 * Kader · Statistik · Historie. A season picked in Historie applies to all tabs (0 = current
 * season, resolved on the server); past seasons have no Übersicht. Tabs without data are hidden.
 */
type Tab = 'overview' | 'table' | 'matches' | 'squad' | 'stats' | 'history';

const props = defineProps<{ id: string }>();
const route = useRoute();
const nav = useNavigationStore();
const teamId = computed(() => Number(props.id));
const menuId = computed(() => Number(route.query.m) || 0);

const ALL_TABS: Tab[] = ['overview', 'table', 'matches', 'squad', 'stats', 'history'];
const tab = ref<Tab>('overview');
/** projectId of a past season, 0 = current. */
const season = ref(0);

const team = useResource<TeamDetail>(
  (signal) => fetchTeam(teamId.value, signal),
  { cacheKey: `team:${props.id}` },
  () => false,
);

// Lazily created resources per tab and season (kept while the page lives).
const cache = new Map<string, Resource<unknown>>();
function resource<T>(
  kind: string,
  fetcher: (signal: AbortSignal) => Promise<T>,
  empty: (d: T) => boolean,
): Resource<T> {
  const key = `${kind}:${props.id}:${season.value}`;
  let r = cache.get(key) as Resource<T> | undefined;
  if (!r) {
    r = useResource<T>(fetcher, { cacheKey: key }, empty);
    cache.set(key, r as Resource<unknown>);
  }
  return r;
}

const ranking = computed(() =>
  resource<Ranking>(
    'ranking',
    (s) => fetchRanking(teamId.value, season.value || undefined, s),
    (d) => !d.rows.length,
  ),
);
const matches = computed(() =>
  resource<TeamMatches>(
    'matches',
    (s) => fetchTeamMatches(teamId.value, season.value || undefined, s),
    (d) => !d.matches.length,
  ),
);
const stats = computed(() =>
  resource<TeamStats>(
    'stats',
    (s) => fetchTeamStats(teamId.value, season.value || undefined, s),
    (d) => !d.totals?.played && !d.scorers.length && !d.minutes.length && !d.cards.length,
  ),
);
// Squad: admins also see hidden players (token sent, never cached, dropped on logout).
// Created lazily inside a computed: run in the page's scope so its watcher ends with the page.
const pageScope = getCurrentScope();
const squads = new Map<number, Resource<Squad>>();
const squad = computed(() => {
  const s = season.value;
  let r = squads.get(s);
  if (!r) {
    const make = () =>
      useViewerResource<Squad>(
        (signal, headers) => fetchSquad(teamId.value, s || undefined, signal, headers),
        `squad:${props.id}:${s}`,
        (d) => !d.players.length,
      );
    r = pageScope?.run(make) ?? make();
    squads.set(s, r);
  }
  return r;
});

const byTab = computed<Partial<Record<Tab, Resource<unknown>>>>(() => ({
  table: ranking.value as Resource<unknown>,
  matches: matches.value as Resource<unknown>,
  squad: squad.value as Resource<unknown>,
  stats: stats.value as Resource<unknown>,
}));

/** A data tab is hidden once its data turned out empty (or the endpoint has nothing for it). */
const hidden = (r: Resource<unknown>) => r.isEmpty.value || (!r.data.value && r.error.value?.kind === 'http4xx');
const tabs = computed<Tab[]>(() =>
  ALL_TABS.filter((t) => {
    if (t === 'overview') return season.value === 0;
    const r = byTab.value[t];
    return !r || !hidden(r);
  }),
);
watch(tabs, (list) => {
  if (!list.includes(tab.value)) tab.value = list[0] ?? 'history';
});

// Load everything of the season: the tabs need to know whether they have data.
function loadSeason(): Promise<unknown> {
  return Promise.all(Object.values(byTab.value).map((r) => r?.load()));
}
watch(season, () => void loadSeason());
onIonViewWillEnter(() => {
  void team.load();
  void loadSeason();
});

const title = computed(() => team.data.value?.label || nav.entriesById.get(menuId.value)?.title || '');
const pastSeason = computed(() =>
  season.value ? (team.data.value?.seasons.find((s) => s.projectId === season.value) ?? null) : null,
);
const split = computed(() => splitMatches(matches.value.data.value?.matches ?? []));
const positions = computed(() => groupByPosition(squad.value.data.value?.players ?? [], de.teams.otherPosition));
const history = computed(() => {
  const t = team.data.value;
  return t ? t.seasons.filter((s) => s.projectId !== t.season.projectId) : [];
});
const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0');

/* ---------- Übersicht ---------- */
const info = computed(() => team.data.value?.info ?? null);
/** Five table rows around the own team (website "Tabelle" box). */
const miniTable = computed(() => {
  const rows = ranking.value.data.value?.rows ?? [];
  const own = rows.findIndex((r) => r.own);
  const start = Math.max(0, Math.min(own - 2, rows.length - 5));
  return own < 0 ? rows.slice(0, 5) : rows.slice(start, start + 5);
});
const matchMeta = (m: Match) =>
  [
    m.date ? `${weekday(m.date)} ${formatDate(m.date)}` : '',
    m.date && m.hasTime && m.status === 'scheduled' ? de.match.kickoff(formatTime(m.date)) : '',
    m.venue?.name ?? (isHome(m) ? de.weekend.homeLong : de.weekend.awayLong),
  ]
    .filter(Boolean)
    .join(' · ');
const chip = (o: string) => ['result-chip', o !== 'S' && `result-chip--${o.toLowerCase()}`];

/* ---------- Statistik ---------- */
const bar = (value: number, max: number) => `${Math.round((value / Math.max(1, max)) * 100)}%`;

function openSeason(projectId: number): void {
  season.value = projectId;
  tab.value = 'table';
}

function onTabKey(event: KeyboardEvent): void {
  const list = tabs.value;
  const i = list.indexOf(tab.value);
  if (event.key === 'ArrowRight') tab.value = list[(i + 1) % list.length]!;
  else if (event.key === 'ArrowLeft') tab.value = list[(i + list.length - 1) % list.length]!;
  else return;
  event.preventDefault();
  (document.getElementById(`tab-${tab.value}`) as HTMLElement | null)?.focus();
}

async function onRefresh(event: RefresherCustomEvent): Promise<void> {
  await Promise.all([team.load(), loadSeason()]);
  await event.target.complete();
}
</script>

<template>
  <IonPage>
    <AppBar :title="title" :back="!menuId">
      <template #end><FavouriteButton v-if="menuId" :menu-id="menuId" /></template>
    </AppBar>
    <IonContent>
      <IonRefresher slot="fixed" @ion-refresh="onRefresh"><IonRefresherContent /></IonRefresher>

      <div class="seg" role="tablist" :aria-label="de.teams.tabsLabel" @keydown="onTabKey">
        <button
          v-for="t in tabs"
          :id="`tab-${t}`"
          :key="t"
          type="button"
          role="tab"
          :aria-selected="tab === t"
          :aria-controls="`panel-${t}`"
          :tabindex="tab === t ? 0 : -1"
          @click="tab = t"
        >
          {{ de.teams.tabs[t] }}
        </button>
      </div>

      <div v-if="pastSeason" class="notice" role="status">
        <AppIcon name="history" />
        <span>{{ de.teams.viewingSeason(pastSeason.season) }}</span>
        <button class="link-more season-reset" type="button" @click="season = 0">{{ de.teams.backToCurrent }}</button>
      </div>
      <OfflineNotice
        v-if="byTab[tab]?.stale.value || ((tab === 'history' || tab === 'overview') && team.stale.value)"
        :updated-at="(byTab[tab] ?? team).updatedAt.value"
      />

      <div :id="`panel-${tab}`" role="tabpanel" :aria-labelledby="`tab-${tab}`">
        <!-- Übersicht -->
        <template v-if="tab === 'overview'">
          <SkeletonRows v-if="team.loading.value" :count="5" :label="de.common.loading" />
          <StateBlock v-else-if="team.error.value && !team.data.value" :error="team.error.value" @retry="team.load()" />
          <template v-else-if="team.data.value">
            <div class="block-head">
              <h2>{{ de.teams.next }}</h2>
            </div>
            <div v-if="team.data.value.next" class="ov-match">
              <p class="ov-match__meta">{{ matchMeta(team.data.value.next) }}</p>
              <div class="score-box ov-score">
                <span class="score-box__team">
                  <img
                    v-if="team.data.value.next.home.logo"
                    class="ov-logo"
                    :src="team.data.value.next.home.logo"
                    alt=""
                  />
                  {{ team.data.value.next.home.name }}
                </span>
                <span class="score-box__score">{{ de.teams.vs }}</span>
                <span class="score-box__team">
                  <img
                    v-if="team.data.value.next.away.logo"
                    class="ov-logo"
                    :src="team.data.value.next.away.logo"
                    alt=""
                  />
                  {{ team.data.value.next.away.name }}
                </span>
              </div>
              <KickoffCountdown
                v-if="team.data.value.next.date && team.data.value.next.hasTime"
                class="pad-x"
                :date="team.data.value.next.date"
              />
              <RouterLink class="rank-more" :to="{ name: 'match', params: { id: team.data.value.next.id } }">
                {{ de.teams.toPreview }} <AppIcon name="arrow" size="sm" />
              </RouterLink>
            </div>
            <p v-else class="data-note">{{ de.teams.noNext }}</p>

            <div class="block-head">
              <h2>{{ de.teams.last }}</h2>
              <span
                v-if="team.data.value.last?.outcome"
                :class="chip(team.data.value.last.outcome)"
                :aria-label="de.weekend.outcome[team.data.value.last.outcome]"
                >{{ team.data.value.last.outcome }}</span
              >
            </div>
            <div v-if="team.data.value.last" class="ov-match">
              <p class="ov-match__meta">{{ matchMeta(team.data.value.last) }}</p>
              <div class="score-box ov-score">
                <span class="score-box__team">
                  <img
                    v-if="team.data.value.last.home.logo"
                    class="ov-logo"
                    :src="team.data.value.last.home.logo"
                    alt=""
                  />
                  {{ team.data.value.last.home.name }}
                </span>
                <span class="score-box__score">{{ scoreText(team.data.value.last) || de.match.noScore }}</span>
                <span class="score-box__team">
                  <img
                    v-if="team.data.value.last.away.logo"
                    class="ov-logo"
                    :src="team.data.value.last.away.logo"
                    alt=""
                  />
                  {{ team.data.value.last.away.name }}
                </span>
              </div>
              <RouterLink class="rank-more" :to="{ name: 'match', params: { id: team.data.value.last.id } }">
                {{ de.teams.toMatch }} <AppIcon name="arrow" size="sm" />
              </RouterLink>
            </div>
            <p v-else class="data-note">{{ de.teams.noLast }}</p>

            <template v-if="miniTable.length">
              <div class="block-head">
                <h2>{{ de.teams.tabs.table }}</h2>
                <a href="#" @click.prevent="tab = 'table'">{{ de.teams.fullTable }}</a>
              </div>
              <table class="tbl">
                <thead>
                  <tr>
                    <th scope="col">{{ de.teams.tableHead.rank }}</th>
                    <th scope="col" class="name">{{ de.teams.tableHead.team }}</th>
                    <th scope="col">{{ de.teams.tableHead.played }}</th>
                    <th scope="col">
                      <abbr :title="de.teams.tableHead.diffLong">{{ de.teams.tableHead.diff }}</abbr>
                    </th>
                    <th scope="col">{{ de.teams.tableHead.points }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="r in miniTable" :key="r.teamId" :class="{ 'is-us': r.own }">
                    <td>{{ r.rank }}</td>
                    <td class="name">{{ r.name }}</td>
                    <td>{{ r.played }}</td>
                    <td>{{ signed(r.goalDiff) }}</td>
                    <td>{{ r.points }}</td>
                  </tr>
                </tbody>
              </table>
              <p v-if="team.data.value.form.length" class="data-note ov-form">
                {{ de.teams.lastFive }} <FormChips :form="team.data.value.form" />
              </p>
            </template>

            <template v-if="info?.trainers.length || info?.email">
              <div class="block-head">
                <h2>{{ de.teams.trainers }}</h2>
              </div>
              <ul class="rows" role="list">
                <li v-for="t in info.trainers" :key="t.name">
                  <div class="row">
                    <img v-if="t.image" class="avatar avatar--img" :src="t.image" alt="" loading="lazy" />
                    <div v-else class="avatar" aria-hidden="true">{{ initials('', '', t.name) }}</div>
                    <div class="row__main">
                      <div class="row__title">{{ t.name }}</div>
                      <div v-if="t.role" class="row__meta">{{ t.role }}</div>
                    </div>
                  </div>
                </li>
                <li v-if="info.email">
                  <button class="row row--btn" type="button" @click="openInBrowser(`mailto:${info.email}`)">
                    <AppIcon name="mail" />
                    <div class="row__main">
                      <div class="row__title">{{ de.teams.contact }}</div>
                      <div class="row__meta">{{ info.email }}</div>
                    </div>
                  </button>
                </li>
              </ul>
            </template>

            <template v-if="info?.times.length">
              <div class="block-head">
                <h2>{{ de.teams.times }}</h2>
              </div>
              <ul class="rows" role="list">
                <li v-for="(t, i) in info.times" :key="i">
                  <div class="row">
                    <span class="ov-day">{{ t.day }}</span>
                    <div class="row__main">
                      <div class="row__title">{{ t.time }}</div>
                      <div v-if="t.place" class="row__meta">{{ t.place }}</div>
                    </div>
                  </div>
                </li>
              </ul>
              <p v-if="info.timesNote" class="data-note">{{ info.timesNote }}</p>
            </template>

            <template v-if="info?.news.length">
              <div class="block-head">
                <h2>{{ de.teams.news }}</h2>
              </div>
              <ul class="rows" role="list">
                <li v-for="a in info.news" :key="a.id"><NewsRow :article="a" /></li>
              </ul>
            </template>
          </template>
        </template>

        <!-- Tabelle -->
        <template v-else-if="tab === 'table'">
          <SkeletonRows v-if="ranking.loading.value" :count="6" :label="de.common.loading" />
          <StateBlock
            v-else-if="ranking.error.value && !ranking.data.value"
            :error="ranking.error.value"
            @retry="ranking.load()"
          />
          <template v-else-if="ranking.data.value">
            <p class="data-note" style="padding-bottom: 0">
              {{
                de.teams.tableNote(
                  ranking.data.value.season.competition,
                  ranking.data.value.season.season,
                  ranking.data.value.matches,
                )
              }}
            </p>
            <table class="tbl">
              <thead>
                <tr>
                  <th scope="col">{{ de.teams.tableHead.rank }}</th>
                  <th scope="col" class="name">{{ de.teams.tableHead.team }}</th>
                  <th scope="col">{{ de.teams.tableHead.played }}</th>
                  <th scope="col">
                    <abbr :title="de.teams.tableHead.diffLong">{{ de.teams.tableHead.diff }}</abbr>
                  </th>
                  <th scope="col">{{ de.teams.tableHead.points }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="r in ranking.data.value.rows" :key="r.teamId" :class="{ 'is-us': r.own }">
                  <td>{{ r.rank }}</td>
                  <td class="name">{{ r.name }}</td>
                  <td>{{ r.played }}</td>
                  <td>{{ signed(r.goalDiff) }}</td>
                  <td>{{ r.points }}</td>
                </tr>
              </tbody>
            </table>
          </template>
        </template>

        <!-- Spielplan -->
        <template v-else-if="tab === 'matches'">
          <SkeletonRows v-if="matches.loading.value" :count="5" :label="de.common.loading" />
          <StateBlock
            v-else-if="matches.error.value && !matches.data.value"
            :error="matches.error.value"
            @retry="matches.load()"
          />
          <template v-else-if="matches.data.value">
            <template v-if="split.upcoming.length">
              <div class="block-head">
                <h2>{{ de.teams.upcoming }}</h2>
              </div>
              <ul class="rows" role="list">
                <li v-for="m in split.upcoming" :key="m.id"><TeamMatchRow :match="m" /></li>
              </ul>
            </template>
            <template v-if="split.results.length">
              <div class="block-head">
                <h2>{{ de.teams.results }}</h2>
              </div>
              <ul class="rows" role="list">
                <li v-for="m in split.results" :key="m.id"><TeamMatchRow :match="m" /></li>
              </ul>
            </template>
          </template>
        </template>

        <!-- Kader -->
        <template v-else-if="tab === 'squad'">
          <SkeletonRows v-if="squad.loading.value" :count="6" :label="de.common.loading" />
          <StateBlock
            v-else-if="squad.error.value && !squad.data.value"
            :error="squad.error.value"
            @retry="squad.load()"
          />
          <template v-for="g in positions" v-else :key="g.position">
            <div class="block-head">
              <h2>{{ g.position }}</h2>
            </div>
            <ul class="rows" role="list">
              <li v-for="p in g.players" :key="p.id">
                <RouterLink class="row" :to="personRoute(p.id, season)">
                  <span class="num-badge">{{ p.jerseyNumber ?? '' }}</span>
                  <img v-if="p.image" class="avatar avatar--img" :src="p.image" alt="" loading="lazy" />
                  <div v-else class="avatar" aria-hidden="true">{{ initials(p.firstname, p.lastname, p.name) }}</div>
                  <div class="row__main">
                    <div class="row__title">{{ p.name }}</div>
                    <div v-if="p.hidden" class="row__meta">{{ de.teams.hiddenPlayer }}</div>
                  </div>
                  <AppIcon name="chevron" class="row__chev" />
                </RouterLink>
              </li>
            </ul>
          </template>
        </template>

        <!-- Statistik -->
        <template v-else-if="tab === 'stats'">
          <SkeletonRows v-if="stats.loading.value" :count="6" :label="de.common.loading" />
          <StateBlock
            v-else-if="stats.error.value && !stats.data.value"
            :error="stats.error.value"
            @retry="stats.load()"
          />
          <template v-else-if="stats.data.value">
            <p class="data-note" style="padding-bottom: 0">
              {{ de.teams.seasonTitle(stats.data.value.season.season) }}
            </p>
            <div v-if="stats.data.value.totals" class="kpis" style="margin-top: var(--space-3)">
              <div>
                <b>{{ stats.data.value.totals.points }}</b><span>{{ de.teams.statPoints }}</span>
              </div>
              <div>
                <b>{{ stats.data.value.totals.won }}</b><span>{{ de.teams.statWins }}</span>
              </div>
              <div>
                <b>{{ stats.data.value.totals.goalsFor }}</b><span>{{ de.teams.statGoalsFor }}</span>
              </div>
              <div>
                <b>{{ stats.data.value.totals.goalsAgainst }}</b><span>{{ de.teams.statGoalsAgainst }}</span>
              </div>
            </div>

            <template v-if="stats.data.value.scorers.length">
              <div class="block-head">
                <h2>{{ de.teams.scorers }}</h2>
              </div>
              <ol class="rank" role="list">
                <li v-for="(s, i) in stats.data.value.scorers" :key="s.person.id">
                  <RouterLink class="rank__item" :to="personRoute(s.person.id, season)">
                    <span class="rank__pos">{{ i + 1 }}</span>
                    <span class="rank__name">{{ s.person.name }}</span>
                    <span class="rank__val">{{ s.goals }}</span>
                    <span class="rank__bar" aria-hidden="true"
                      ><i :style="{ '--w': bar(s.goals, stats.data.value.scorers[0]!.goals) }"></i
                    ></span>
                  </RouterLink>
                </li>
              </ol>
            </template>

            <template v-if="stats.data.value.minutes.length">
              <div class="block-head">
                <h2>{{ de.teams.mostMinutes }}</h2>
              </div>
              <ol class="rank" role="list">
                <li v-for="(s, i) in stats.data.value.minutes" :key="s.person.id">
                  <RouterLink class="rank__item" :to="personRoute(s.person.id, season)">
                    <span class="rank__pos">{{ i + 1 }}</span>
                    <span class="rank__name">{{ s.person.name }}</span>
                    <span class="rank__val">{{ de.person.minutesValue(s.minutes) }}</span>
                    <span class="rank__bar" aria-hidden="true"
                      ><i :style="{ '--w': bar(s.minutes, stats.data.value.minutes[0]!.minutes) }"></i
                    ></span>
                  </RouterLink>
                </li>
              </ol>
            </template>

            <template v-if="stats.data.value.cards.length">
              <div class="block-head">
                <h2>{{ de.teams.cards }}</h2>
              </div>
              <ol class="rank" role="list">
                <li v-for="(c, i) in stats.data.value.cards" :key="c.person.id">
                  <RouterLink class="rank__item" :to="personRoute(c.person.id, season)">
                    <span class="rank__pos">{{ i + 1 }}</span>
                    <span class="rank__name">{{ c.person.name }}</span>
                    <span class="rank__val card-counts" :aria-label="de.teams.cardsLabel(c.yellow, c.yellowRed, c.red)">
                      <span v-if="c.yellow" aria-hidden="true"
                        ><span class="card-swatch card-swatch--yellow"></span>{{ c.yellow }}</span
                      >
                      <span v-if="c.yellowRed" aria-hidden="true"
                        ><span class="card-swatch card-swatch--yellowred"></span>{{ c.yellowRed }}</span
                      >
                      <span v-if="c.red" aria-hidden="true"
                        ><span class="card-swatch card-swatch--red"></span>{{ c.red }}</span
                      >
                    </span>
                  </RouterLink>
                </li>
              </ol>
            </template>
          </template>
        </template>

        <!-- Historie -->
        <template v-else>
          <SkeletonRows v-if="team.loading.value" :count="4" :label="de.common.loading" />
          <StateBlock v-else-if="team.error.value && !team.data.value" :error="team.error.value" @retry="team.load()" />
          <p v-else-if="!history.length" class="data-note">{{ de.teams.noHistory }}</p>
          <ul v-else class="rows" role="list" style="margin-top: var(--space-3)">
            <li v-for="s in history" :key="s.projectId">
              <button class="row row--btn" type="button" @click="openSeason(s.projectId)">
                <div class="row__main">
                  <div class="row__title">{{ de.teams.seasonTitle(s.season) }}</div>
                  <div class="row__meta">{{ de.teams.seasonMeta(s.competition, s.rank) }}</div>
                </div>
                <AppIcon name="chevron" class="row__chev" />
              </button>
            </li>
          </ul>
        </template>
      </div>
    </IonContent>
  </IonPage>
</template>

<style scoped>
.seg {
  position: sticky;
  top: 0;
  z-index: 2;
  overflow-x: auto;
}
.seg button {
  flex: none;
}
.row--btn {
  width: 100%;
  text-align: left;
}
.avatar--img {
  object-fit: cover;
  padding: 0;
}
.season-reset {
  margin-left: auto;
  font-size: var(--fs-small);
  color: var(--color-primary);
}
.ov-match__meta {
  padding: 0 var(--space-4);
  font-size: var(--fs-small);
  color: var(--color-ink-muted);
}
.ov-score .score-box__team {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-2);
}
.ov-logo {
  width: 44px;
  height: 44px;
  object-fit: contain;
}
.rank-more {
  display: flex;
  align-items: center;
  gap: var(--space-1);
}
.ov-form {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}
.ov-day {
  min-width: 2.5rem;
  font-family: var(--font-display);
  font-weight: 700;
  text-transform: uppercase;
  color: var(--color-primary);
}
.rank__item {
  color: inherit;
  text-decoration: none;
}
.card-counts {
  display: inline-flex;
  gap: 8px;
  align-items: center;
}
.card-counts > span {
  display: inline-flex;
  align-items: center;
  gap: 3px;
}
.card-swatch {
  display: inline-block;
  width: 9px;
  height: 12px;
  border-radius: 1px;
  background: var(--color-card-yellow);
}
.card-swatch--yellowred {
  background: linear-gradient(135deg, var(--color-card-yellow) 50%, var(--color-card-red) 50%);
}
.card-swatch--red {
  background: var(--color-card-red);
}
</style>

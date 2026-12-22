<script setup lang="ts">
import {
  IonContent,
  IonPage,
  IonRefresher,
  IonRefresherContent,
  onIonViewWillEnter,
  type RefresherCustomEvent,
} from '@ionic/vue';
import { computed, ref, watch } from 'vue';
import AdminBadge from '@/components/AdminBadge.vue';
import AppBar from '@/components/AppBar.vue';
import SearchField from '@/components/SearchField.vue';
import SkeletonRows from '@/components/SkeletonRows.vue';
import StateBlock from '@/components/StateBlock.vue';
import { de } from '@/i18n/de';
import type { StatMatch, TeamKey, TeamStats } from '@/models/stats';
import { useAdminStore } from '@/stores/admin';
import { dayDate, formatDate } from '@/utils/dates';
import { fold, formatNumber } from '@/utils/fold';

/**
 * Admin: Mannschaftsstatistik (spec §4.12.2): team chips, KPIs, segments Serien · Rekorde ·
 * Heim/Ausw. · Saisons · Gegner (instead of the website's jump bar).
 */
type Tab = 'streaks' | 'records' | 'homeAway' | 'seasons' | 'opponents';
const TABS: Tab[] = ['streaks', 'records', 'homeAway', 'seasons', 'opponents'];
const TEAMS: TeamKey[] = ['1', '2', 'beide'];
const STREAKS = ['wins', 'unbeaten', 'winless', 'losses', 'clean', 'scored'] as const;
const RUNNING = ['wins', 'unbeaten', 'scored'] as const;

const admin = useAdminStore();
const team = ref<TeamKey>('1');
const tab = ref<Tab>('streaks');
const query = ref('');

const entry = computed(() => admin.teams[team.value]);
const t = computed<TeamStats | null>(() => entry.value.data);

watch(team, () => {
  if (!entry.value.data) void entry.value.load();
});
onIonViewWillEnter(() => {
  if (!entry.value.data) void entry.value.load();
});

const teamChoices = computed(() => {
  const available = t.value?.available ?? admin.teams['1'].data?.available;
  return TEAMS.filter((k) => k === '1' || !available || available[k]);
});

const firstSeason = computed(() => t.value?.seasons[t.value.seasons.length - 1]?.season ?? '');
const day = (d: string | null) => (d ? formatDate(dayDate(d)) : '');
const pps = (n: number) => formatNumber(n, 2);
const matchMeta = (m: StatMatch) =>
  [day(m.date), m.season, m.home ? de.admin.tm.home : de.admin.tm.away].filter(Boolean).join(' · ');
const records = computed(() =>
  t.value
    ? [
        { title: de.admin.tm.biggestWins, list: t.value.records.wins },
        { title: de.admin.tm.biggestLosses, list: t.value.records.losses },
        { title: de.admin.tm.mostGoals, list: t.value.records.goals },
      ].filter((r) => r.list.length)
    : [],
);
const homeAway = computed(() =>
  t.value
    ? [
        { label: de.admin.tm.home, r: t.value.homeAway.home },
        { label: de.admin.tm.away, r: t.value.homeAway.away },
        { label: de.admin.tm.total, r: t.value.homeAway.total },
      ]
    : [],
);
const opponents = computed(() => {
  const q = fold(query.value);
  const all = t.value?.opponents ?? [];
  return q ? all.filter((o) => fold(o.name).includes(q)) : all;
});

function onTabKey(event: KeyboardEvent): void {
  const i = TABS.indexOf(tab.value);
  if (event.key === 'ArrowRight') tab.value = TABS[(i + 1) % TABS.length]!;
  else if (event.key === 'ArrowLeft') tab.value = TABS[(i + TABS.length - 1) % TABS.length]!;
  else return;
  event.preventDefault();
  document.getElementById(`ms-tab-${tab.value}`)?.focus();
}

async function onRefresh(event: RefresherCustomEvent): Promise<void> {
  await entry.value.load();
  await event.target.complete();
}
</script>

<template>
  <IonPage>
    <AppBar :title="de.admin.teams" />
    <IonContent>
      <IonRefresher slot="fixed" @ion-refresh="onRefresh"><IonRefresherContent /></IonRefresher>
      <div class="seg" role="tablist" :aria-label="de.admin.tm.tabsLabel" @keydown="onTabKey">
        <button
          v-for="k in TABS"
          :id="`ms-tab-${k}`"
          :key="k"
          type="button"
          role="tab"
          :aria-selected="tab === k"
          aria-controls="ms-panel"
          :tabindex="tab === k ? 0 : -1"
          @click="tab = k"
        >
          {{ de.admin.tm.tabs[k] }}
        </button>
      </div>
      <AdminBadge :loaded-at="entry.loadedAt" />
      <div v-if="teamChoices.length > 1" class="chips" role="group" :aria-label="de.admin.tm.chooseTeam">
        <button v-for="k in teamChoices" :key="k" type="button" :aria-pressed="team === k" @click="team = k">
          {{ de.admin.tm.teams[k] }}
        </button>
      </div>

      <SkeletonRows v-if="entry.loading && !t" :count="6" :label="de.common.loading" />
      <StateBlock v-else-if="entry.error && !t" :error="entry.error" @retry="entry.load()" />
      <p v-else-if="t && !t.configured" class="data-note">{{ de.admin.notConfigured }}</p>
      <p v-else-if="t && !t.summary.sp" class="data-note">{{ de.admin.tm.noData }}</p>
      <template v-else-if="t">
        <div class="kpis">
          <div>
            <b>{{ formatNumber(t.summary.sp) }}</b><span>{{ de.admin.tm.matchesSince(firstSeason) }}</span>
          </div>
          <div>
            <b>{{ t.summary.s }}–{{ t.summary.u }}–{{ t.summary.n }}</b
            ><span>{{ de.admin.tm.balance }}</span>
          </div>
          <div>
            <b>{{ formatNumber(t.summary.gf) }}:{{ formatNumber(t.summary.ga) }}</b
            ><span>{{ de.admin.tm.goals }}</span>
          </div>
          <div>
            <b>{{ pps(t.summary.pps) }}</b><span>{{ de.admin.tm.pps }}</span>
          </div>
        </div>

        <div id="ms-panel" role="tabpanel" :aria-labelledby="`ms-tab-${tab}`">
          <!-- Serien -->
          <template v-if="tab === 'streaks'">
            <p v-if="!t.single" class="data-note">{{ de.admin.tm.singleOnly }}</p>
            <template v-else>
              <div class="block-head">
                <h2>{{ de.admin.tm.running }}</h2>
              </div>
              <div class="facts">
                <div v-for="k in RUNNING" :key="k">
                  <b>{{ t.streaks[k]?.current ?? 0 }}</b><span>{{ de.admin.tm.runningShort[k] }}</span>
                </div>
              </div>
              <div class="block-head">
                <h2>{{ de.admin.tm.recordStreaks }}</h2>
              </div>
              <table class="mini-tbl">
                <thead>
                  <tr>
                    <th scope="col">{{ de.admin.tm.streakHead.name }}</th>
                    <th scope="col">{{ de.admin.tm.streakHead.best }}</th>
                    <th scope="col">{{ de.admin.tm.streakHead.current }}</th>
                  </tr>
                </thead>
                <tbody>
                  <template v-for="k in STREAKS" :key="k">
                    <tr v-if="t.streaks[k]">
                      <td>
                        {{ de.admin.tm.streaks[k] }}
                        <span v-if="t.streaks[k]!.from" class="sub"
                          >{{ day(t.streaks[k]!.from) }} – {{ day(t.streaks[k]!.to) }}</span
                        >
                      </td>
                      <td>
                        <b>{{ t.streaks[k]!.best }}</b>
                      </td>
                      <td>{{ t.streaks[k]!.current || '–' }}</td>
                    </tr>
                  </template>
                </tbody>
              </table>
              <p class="data-note">{{ de.admin.tm.streakNote }}</p>
            </template>
          </template>

          <!-- Rekorde -->
          <template v-else-if="tab === 'records'">
            <template v-for="r in records" :key="r.title">
              <div class="block-head">
                <h2>{{ r.title }}</h2>
              </div>
              <ul class="rows" role="list">
                <li v-for="(m, i) in r.list" :key="i">
                  <div class="row">
                    <div class="row__main">
                      <div class="row__title">{{ m.opponent }}</div>
                      <div class="row__meta">{{ matchMeta(m) }}</div>
                    </div>
                    <span class="score">{{ m.gf }}:{{ m.ga }}</span>
                  </div>
                </li>
              </ul>
            </template>
          </template>

          <!-- Heim/Auswärts + Ergebnis-Raster -->
          <template v-else-if="tab === 'homeAway'">
            <table class="mini-tbl" style="margin-top: var(--space-3)">
              <thead>
                <tr>
                  <th scope="col" class="l">{{ de.admin.tm.haHead.where }}</th>
                  <th scope="col">{{ de.admin.tm.haHead.sp }}</th>
                  <th scope="col">{{ de.admin.tm.haHead.s }}</th>
                  <th scope="col">{{ de.admin.tm.haHead.u }}</th>
                  <th scope="col">{{ de.admin.tm.haHead.n }}</th>
                  <th scope="col">{{ de.admin.tm.haHead.goals }}</th>
                  <th scope="col">
                    <abbr :title="de.admin.tm.haHead.ppsLong">{{ de.admin.tm.haHead.pps }}</abbr>
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="h in homeAway" :key="h.label">
                  <th scope="row" class="l">{{ h.label }}</th>
                  <td>{{ h.r.sp }}</td>
                  <td>{{ h.r.s }}</td>
                  <td>{{ h.r.u }}</td>
                  <td>{{ h.r.n }}</td>
                  <td>{{ h.r.gf }}:{{ h.r.ga }}</td>
                  <td>{{ pps(h.r.pps) }}</td>
                </tr>
              </tbody>
            </table>
            <div class="block-head">
              <h2>{{ de.admin.tm.grid }}</h2>
            </div>
            <p v-if="t.grid.most" class="data-note" style="padding-top: 0">
              {{ de.admin.tm.most(`${t.grid.most.gf}:${t.grid.most.ga}`, t.grid.most.n) }}
            </p>
            <div class="grid-scroll">
              <table class="mini-tbl grid-tbl">
                <caption class="visually-hidden">
                  {{
                    de.admin.tm.gridCaption
                  }}
                </caption>
                <thead>
                  <tr>
                    <th scope="col"><abbr :title="`${de.admin.tm.gridOwn} / ${de.admin.tm.gridAgainst}`">:</abbr></th>
                    <th v-for="(_, ga) in t.grid.grid[0]" :key="ga" scope="col">
                      {{ ga === t.grid.grid.length - 1 ? `${ga}+` : ga }}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(row, gf) in t.grid.grid" :key="gf">
                    <th scope="row">{{ gf === t.grid.grid.length - 1 ? `${gf}+` : gf }}</th>
                    <td v-for="(n, ga) in row" :key="ga" :class="{ win: gf > ga, loss: gf < ga, muted: !n }">
                      {{ n }}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </template>

          <!-- Saisons -->
          <template v-else-if="tab === 'seasons'">
            <p v-if="!t.single" class="data-note">{{ de.admin.tm.singleOnly }}</p>
            <ul v-else class="rows" role="list" style="margin-top: var(--space-3)">
              <li v-for="s in t.seasons" :key="s.season">
                <div class="row">
                  <div class="row__main">
                    <div class="row__title">
                      {{ s.season }}
                      <span v-if="s.running" class="tag tag--soft">{{ de.admin.tm.runningSeason }}</span>
                      <span v-if="s.season === t.bestSeason" class="tag">{{ de.admin.tm.best }}</span>
                      <span v-if="s.season === t.worstSeason" class="tag tag--soft">{{ de.admin.tm.worst }}</span>
                    </div>
                    <div class="row__meta">
                      {{ de.admin.tm.seasonMeta(s.league, s.place, s.teams) }} · {{ s.s }}–{{ s.u }}–{{ s.n }} ·
                      {{ s.gf }}:{{ s.ga }}
                    </div>
                  </div>
                  <span class="score">{{ de.admin.tm.pts(s.pts) }}</span>
                </div>
              </li>
            </ul>
          </template>

          <!-- Gegner -->
          <template v-else>
            <ul v-if="t.favourite || t.bogey" class="rows" role="list" style="margin-top: var(--space-3)">
              <li
                v-for="h in [
                  { label: de.admin.tm.favourite, o: t.favourite },
                  { label: de.admin.tm.bogey, o: t.bogey },
                ].filter((x) => x.o)"
                :key="h.label"
              >
                <div class="row">
                  <div class="row__main">
                    <span class="eyebrow">{{ h.label }}</span>
                    <div class="row__title">{{ h.o!.name }}</div>
                    <div class="row__meta">
                      {{ de.admin.tm.oppMeta(h.o!.sp, h.o!.s, h.o!.u, h.o!.n, h.o!.gf, h.o!.ga) }}
                    </div>
                  </div>
                  <span class="score">{{ pps(h.o!.pps) }}</span>
                </div>
              </li>
            </ul>
            <SearchField v-model="query" :label="de.admin.tm.searchClub" />
            <ul v-if="opponents.length" class="rows" role="list">
              <li v-for="o in opponents" :key="o.name">
                <div class="row">
                  <div class="row__main">
                    <div class="row__title">{{ o.name }}</div>
                    <div class="row__meta">{{ de.admin.tm.oppMeta(o.sp, o.s, o.u, o.n, o.gf, o.ga) }}</div>
                  </div>
                  <span class="score"
                    ><abbr :title="de.admin.tm.pps">{{ pps(o.pps) }}</abbr></span
                  >
                </div>
              </li>
            </ul>
            <p v-else class="data-note" role="status">{{ de.admin.tm.noClub }}</p>
          </template>
        </div>
      </template>
    </IonContent>
  </IonPage>
</template>

<style scoped>
.seg {
  position: sticky;
  top: 0;
  z-index: 2;
}
.mini-tbl .l {
  text-align: left;
}
.grid-scroll {
  overflow-x: auto;
  padding: 0 var(--space-4) var(--space-4);
}
.grid-tbl {
  min-width: 320px;
}
.grid-tbl td,
.grid-tbl th {
  text-align: center;
}
.grid-tbl td.win {
  color: var(--color-ink);
  font-weight: 700;
}
.grid-tbl td.loss {
  color: var(--color-primary);
}
</style>

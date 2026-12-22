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
import { fetchPerson } from '@/api/persons';
import AppBar from '@/components/AppBar.vue';
import AppIcon from '@/components/AppIcon.vue';
import OfflineNotice from '@/components/OfflineNotice.vue';
import SkeletonRows from '@/components/SkeletonRows.vue';
import StateBlock from '@/components/StateBlock.vue';
import { useViewerResource } from '@/composables/useViewerResource';
import { de } from '@/i18n/de';
import type { Person, PersonGame, PlayerStats } from '@/models/person';
import { dateBlock, dayDate, formatDate, weekday } from '@/utils/dates';
import { initials } from '@/utils/team';

/**
 * Person / player page like the website's player page (spec §4.3 P-1 … P-3, §4.13.8.7): number,
 * position, team, league and season; appearances (of the team's matches), minutes, goals, cards;
 * "Saison im Detail", the matches of the season, and all seasons ("Stationen") that open their
 * matches. Same counting as com_scd_stats.
 */
/** `season`: projectId from the link (Kader of a past season, old match); 0 = newest season. */
const props = withDefaults(defineProps<{ id: string; season?: number }>(), { season: 0 });

const person = useViewerResource<Person>(
  (signal, headers) => fetchPerson(Number(props.id), props.season, signal, headers),
  props.season ? `person:${props.id}:${props.season}` : `person:${props.id}`,
  () => false,
);
onIonViewWillEnter(() => void person.load());

const p = computed(() => person.data.value);
const now = computed(() => p.value?.current ?? null);
const eyebrow = computed(() =>
  [p.value?.jerseyNumber ? de.person.number(p.value.jerseyNumber) : '', p.value?.position].filter(Boolean).join(' · '),
);
const avgMinutes = computed(() => (now.value?.matches ? Math.round(now.value.minutes / now.value.matches) : 0));
const minPerGoal = computed(() => (now.value?.goals ? Math.round(now.value.minutes / now.value.goals) : 0));
const since = computed(() => p.value?.seasons.at(-1)?.season ?? '');

/** Open season rows of "Stationen" (projectId). */
const open = ref(new Set<number>());
function toggle(projectId: number): void {
  const next = new Set(open.value);
  if (next.has(projectId)) next.delete(projectId);
  else next.add(projectId);
  open.value = next;
}

const cardKinds = [
  ['yellowCards', 'yellow'],
  ['yellowRedCards', 'yellowred'],
  ['redCards', 'red'],
] as const;
const cardsLabel = (s: PlayerStats | PersonGame) => de.person.cardsLabel(s.yellowCards, s.yellowRedCards, s.redCards);
const gameMeta = (g: PersonGame) =>
  [
    de.person.minutesValue(g.minutes),
    g.started ? de.person.started : de.person.subbedIn,
    g.goals ? de.person.nGoals(g.goals) : '',
  ]
    .filter(Boolean)
    .join(' · ');
const block = (g: PersonGame) => (g.date ? dateBlock(g.date) : { day: '', month: '' });
const chip = (o: string) => ['result-chip', o !== 'S' && `result-chip--${o.toLowerCase()}`];
const thousands = (n: number) => n.toLocaleString('de-DE');

async function onRefresh(event: RefresherCustomEvent): Promise<void> {
  await person.load();
  await event.target.complete();
}
</script>

<template>
  <IonPage>
    <AppBar :title="p?.team?.label || de.person.title" back />
    <IonContent>
      <IonRefresher slot="fixed" @ion-refresh="onRefresh"><IonRefresherContent /></IonRefresher>
      <OfflineNotice v-if="person.stale.value" :updated-at="person.updatedAt.value" />

      <SkeletonRows v-if="person.loading.value" :count="3" :label="de.common.loading" />
      <StateBlock v-else-if="person.error.value && !p" :error="person.error.value" @retry="person.load()" />

      <template v-else-if="p">
        <header class="pad person-head">
          <img v-if="p.image" class="avatar avatar--lg avatar--img" :src="p.image" alt="" decoding="async" />
          <div v-else class="avatar avatar--lg" aria-hidden="true">{{ initials(p.firstname, p.lastname, p.name) }}</div>
          <div>
            <span v-if="eyebrow" class="eyebrow">{{ eyebrow }}</span>
            <h1 class="person-name">
              {{ p.firstname }} <span class="person-name__last">{{ p.lastname }}</span>
            </h1>
            <div class="person-tags">
              <RouterLink v-if="p.team" class="tag" :to="{ name: 'team', params: { id: p.team.id } }">{{
                p.team.label
              }}</RouterLink>
              <span v-if="now?.competition" class="tag tag--soft">{{ now.competition }}</span>
              <span v-if="now?.season" class="tag tag--soft">{{ de.person.season(now.season) }}</span>
            </div>
            <p v-if="p.birthday" class="small muted">{{ de.person.born(formatDate(dayDate(p.birthday))) }}</p>
            <p v-if="p.hidden" class="small muted">{{ de.person.hidden }}</p>
          </div>
        </header>

        <template v-if="now">
          <dl class="person-stats">
            <div>
              <dt>{{ de.person.games }}</dt>
              <dd>
                {{ now.matches
                }}<small
                  v-if="now.teamMatches && now.teamMatches >= now.matches"
                  :aria-label="de.person.ofMatches(now.teamMatches)"
                  >/{{ now.teamMatches }}</small
                >
              </dd>
            </div>
            <div>
              <dt>{{ de.person.minutes }}</dt>
              <dd>{{ de.person.minutesValue(now.minutes) }}</dd>
            </div>
            <div>
              <dt>{{ de.person.goals }}</dt>
              <dd>{{ now.goals }}</dd>
            </div>
            <div>
              <dt>{{ de.person.cards }}</dt>
              <dd class="card-counts" :aria-label="cardsLabel(now)">
                <span v-for="[key, kind] in cardKinds" :key="kind" aria-hidden="true"
                  ><span :class="['card-swatch', `card-swatch--${kind}`]"></span>{{ now[key] }}</span
                >
              </dd>
            </div>
          </dl>

          <div class="block-head">
            <div>
              <span class="eyebrow">{{ [now.competition, now.season].filter(Boolean).join(' · ') }}</span>
              <h2>{{ de.person.seasonDetail }}</h2>
            </div>
          </div>
          <div class="kpis">
            <div>
              <b
                >{{ now.starts }}<small>/{{ now.matches }}</small></b
              ><span>{{ de.person.starts }}</span>
            </div>
            <div>
              <b>{{ now.substitutedIn }}</b><span>{{ de.person.subs }}</span>
            </div>
            <div>
              <b>{{ avgMinutes }}′</b><span>{{ de.person.avgMinutes }}</span>
            </div>
            <div>
              <b>{{ minPerGoal ? `${minPerGoal}′` : '–' }}</b><span>{{ de.person.minPerGoal }}</span>
            </div>
          </div>

          <template v-if="now.games.length">
            <div class="block-head">
              <h2>{{ de.person.matches }}</h2>
            </div>
            <ul class="rows" role="list">
              <li v-for="g in now.games" :key="g.id">
                <RouterLink class="row" :to="{ name: 'match', params: { id: g.id } }">
                  <div class="date-blk">
                    <b>{{ block(g).day }}</b><span>{{ block(g).month }}</span>
                  </div>
                  <div class="row__main">
                    <div class="row__title">
                      <b v-if="g.isHome">{{ g.home }}</b><template v-else>{{ g.home }}</template> –
                      <b v-if="!g.isHome">{{ g.away }}</b><template v-else>{{ g.away }}</template>
                    </div>
                    <div class="row__meta">
                      {{ g.date ? `${weekday(g.date)} · ` : '' }}{{ gameMeta(g) }}
                      <span v-for="[key, kind] in cardKinds" :key="kind"
                        ><span
                          v-if="g[key]"
                          :class="['card-swatch', `card-swatch--${kind}`]"
                          :title="cardsLabel(g)"
                        ></span
                      ></span>
                    </div>
                  </div>
                  <span class="score">{{ g.result ? `${g.result.home}:${g.result.away}` : '–:–' }}</span>
                  <span v-if="g.outcome" :class="chip(g.outcome)" :aria-label="de.weekend.outcome[g.outcome]">{{
                    g.outcome
                  }}</span>
                </RouterLink>
              </li>
            </ul>
          </template>
        </template>
        <p v-else class="data-note">{{ de.person.noMatches }}</p>

        <template v-if="p.seasons.length">
          <div class="block-head">
            <div>
              <span v-if="since" class="eyebrow">{{ de.person.since(since) }}</span>
              <h2>{{ de.person.allSeasons }}</h2>
            </div>
          </div>
          <table class="mini-tbl career">
            <thead>
              <tr>
                <th scope="col">{{ de.person.head.season }}</th>
                <th scope="col">
                  <abbr :title="de.person.games">{{ de.person.head.matches }}</abbr>
                </th>
                <th scope="col">{{ de.person.head.starts }}</th>
                <th scope="col">{{ de.person.head.minutes }}</th>
                <th scope="col">{{ de.person.head.goals }}</th>
                <th scope="col">{{ de.person.head.cards }}</th>
              </tr>
            </thead>
            <tbody v-for="s in p.seasons" :key="s.projectId">
              <tr
                :class="{ 'is-us': s.projectId === now?.projectId, 'career__row--open': s.games.length }"
                @click="s.games.length && toggle(s.projectId)"
              >
                <td>
                  <button
                    v-if="s.games.length"
                    class="career__toggle"
                    type="button"
                    :aria-expanded="open.has(s.projectId)"
                    :aria-label="de.person.showMatches(`${s.season} ${s.competition}`)"
                  >
                    <AppIcon name="chevron" class="career__chev" />
                  </button>
                  {{ s.season }}
                  <span class="sub">{{ [s.competition, s.team?.label].filter(Boolean).join(' · ') }}</span>
                </td>
                <td>{{ s.matches }}</td>
                <td>{{ s.starts }}</td>
                <td>{{ thousands(s.minutes) }}′</td>
                <td>{{ s.goals }}</td>
                <td :aria-label="cardsLabel(s)">
                  <span class="card-counts">
                    <span v-for="[key, kind] in cardKinds" :key="kind" aria-hidden="true"
                      ><span :class="['card-swatch', `card-swatch--${kind}`]"></span>{{ s[key] }}</span
                    >
                  </span>
                </td>
              </tr>
              <tr v-if="open.has(s.projectId)" class="career__games">
                <td colspan="6">
                  <ul class="rows" role="list">
                    <li v-for="g in s.games" :key="g.id">
                      <RouterLink class="row" :to="{ name: 'match', params: { id: g.id } }">
                        <div class="row__main">
                          <div class="row__title">{{ g.isHome ? g.away : g.home }}</div>
                          <div class="row__meta">
                            {{ g.date ? `${formatDate(g.date)} · ` : ''
                            }}{{ g.isHome ? de.match.homeGame : de.match.awayGame }} ·
                            {{ gameMeta(g) }}
                          </div>
                        </div>
                        <span class="score">{{ g.result ? `${g.result.home}:${g.result.away}` : '–:–' }}</span>
                        <span v-if="g.outcome" :class="chip(g.outcome)" :aria-label="de.weekend.outcome[g.outcome]">{{
                          g.outcome
                        }}</span>
                      </RouterLink>
                    </li>
                  </ul>
                </td>
              </tr>
            </tbody>
            <tfoot v-if="p.seasons.length > 1">
              <tr>
                <th scope="row">{{ de.person.total }}</th>
                <td>{{ p.career.matches }}</td>
                <td>{{ p.career.starts }}</td>
                <td>{{ thousands(p.career.minutes) }}′</td>
                <td>{{ p.career.goals }}</td>
                <td :aria-label="cardsLabel(p.career)">
                  <span class="card-counts">
                    <span v-for="[key, kind] in cardKinds" :key="kind" aria-hidden="true"
                      ><span :class="['card-swatch', `card-swatch--${kind}`]"></span>{{ p.career[key] }}</span
                    >
                  </span>
                </td>
              </tr>
            </tfoot>
          </table>
        </template>
      </template>
    </IonContent>
  </IonPage>
</template>

<style scoped>
.person-head {
  display: flex;
  gap: var(--space-4);
  align-items: center;
}
.person-name {
  font-size: 1.875rem;
  text-transform: uppercase;
  line-height: 1.05;
}
.person-name__last {
  color: var(--color-primary);
}
.person-tags {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  margin-top: var(--space-2);
}
.person-tags a {
  text-decoration: none;
}
.avatar--img {
  object-fit: cover;
  padding: 0;
}
.person-stats {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  margin: 0;
  border-block: 1px solid var(--color-border);
}
.person-stats > div {
  padding: var(--space-3) var(--space-2);
  text-align: center;
}
.person-stats > div + div {
  border-left: 1px solid var(--color-border);
}
.person-stats dt {
  font-family: var(--font-display);
  font-weight: 600;
  font-size: var(--fs-xs);
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--color-ink-muted);
}
.person-stats dd {
  margin: 0;
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 1.5rem;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
}
.person-stats small,
.kpis small {
  font-size: 0.6em;
  color: var(--color-ink-muted);
}
/* Same line box as the other figures (1.5rem × 1.2), so "Karten" sits on their level. */
.person-stats .card-counts {
  justify-content: center;
  height: 1.8rem;
  font-size: 1rem;
}
.card-counts {
  display: flex;
  gap: 6px;
  align-items: center;
  white-space: nowrap;
}
td > .card-counts {
  display: inline-flex;
  vertical-align: middle;
}
.career__row--open {
  cursor: pointer;
}
.card-counts > span {
  display: inline-flex;
  align-items: center;
  gap: 2px;
}
.card-swatch {
  display: inline-block;
  width: 8px;
  height: 11px;
  margin-left: 3px;
  border-radius: 1px;
  vertical-align: middle;
  background: var(--color-card-yellow);
}
.card-swatch--yellowred {
  background: linear-gradient(135deg, var(--color-card-yellow) 50%, var(--color-card-red) 50%);
}
.card-swatch--red {
  background: var(--color-card-red);
}
.career td:first-child,
.career th:first-child {
  text-align: left;
}
.career__toggle {
  display: inline-grid;
  place-items: center;
  width: 28px;
  height: 28px;
  margin: -4px 2px -4px -6px;
  vertical-align: middle;
  color: var(--color-ink-muted);
}
.career__chev {
  transition: transform 0.15s;
}
.career__toggle[aria-expanded='true'] .career__chev {
  transform: rotate(180deg);
}
.career__games > td {
  padding: 0;
}
.career__games .row {
  padding-inline: var(--space-2);
}
.career .is-us td {
  font-weight: 700;
}
.mini-tbl tfoot th,
.mini-tbl tfoot td {
  font-weight: 700;
  color: var(--color-ink);
  font-family: inherit;
  font-size: inherit;
  letter-spacing: 0;
  text-transform: none;
}
.mini-tbl tfoot th {
  text-align: left;
}
</style>

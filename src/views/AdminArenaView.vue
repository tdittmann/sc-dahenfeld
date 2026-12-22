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
import { useRoute } from 'vue-router';
import AdminBadge from '@/components/AdminBadge.vue';
import AppBar from '@/components/AppBar.vue';
import AppIcon from '@/components/AppIcon.vue';
import ArenaBars from '@/components/ArenaBars.vue';
import ArenaLead from '@/components/ArenaLead.vue';
import ArenaSlotGrid from '@/components/ArenaSlotGrid.vue';
import SkeletonRows from '@/components/SkeletonRows.vue';
import StateBlock from '@/components/StateBlock.vue';
import { de } from '@/i18n/de';
import type { ArenaPeriod, ArenaStats } from '@/models/stats';
import { useAdminStore } from '@/stores/admin';
import { formatDate, dayDate } from '@/utils/dates';
import { hours, sign } from '@/utils/arena';

/**
 * Admin: Arena-Auslastung (spec §4.17.6a, AR-6; mockup app/admin-arena*.html). Route
 * /admin/arena?period=week|month|year&date=YYYY-MM-DD, API GET scdstats/arena. All values come
 * finished from the server (same model as the website page); nothing is calculated here.
 */
const PERIODS: ArenaPeriod[] = ['week', 'month', 'year'];
const ar = de.admin.ar;

const route = useRoute();
const admin = useAdminStore();
const qPeriod = String(route.query.period ?? '');
const qDate = String(route.query.date ?? '');
const period = ref<ArenaPeriod>(PERIODS.includes(qPeriod as ArenaPeriod) ? (qPeriod as ArenaPeriod) : 'week');
const date = ref<string | null>(/^\d{4}-\d{2}-\d{2}$/.test(qDate) ? qDate : null);

const entry = computed(() => admin.arena(period.value, date.value));
const a = computed<ArenaStats | null>(() => entry.value.data);

function ensure(): void {
  if (!entry.value.data && !entry.value.loading) void entry.value.load();
}
watch(entry, ensure);
onIonViewWillEnter(ensure);

function choose(p: ArenaPeriod): void {
  if (p === period.value) return;
  // Like the website: the new period contains the first day of the one shown.
  date.value = a.value?.period.start ?? date.value;
  period.value = p;
}
function step(to: { date: string } | null): void {
  if (to) date.value = to.date;
}

const label = computed(() => {
  if (!a.value) return { main: '', sub: '' };
  const [main = '', ...rest] = a.value.period.label.split(' · ');
  return { main, sub: [...rest, a.value.period.sub].filter(Boolean).join(' · ') };
});
const since = computed(() => (a.value?.recordingSince ? formatDate(dayDate(a.value.recordingSince)) : ''));
const deltas = computed(() => {
  const c = a.value?.comparison;
  if (!c) return null;
  const cls = (n: number) => (n > 0 ? 'is-up' : n < 0 ? 'is-down' : '');
  return {
    hours: { text: ar.deltaHours(sign(c.deltaHours), hours(Math.abs(c.deltaHours)), c.label), cls: cls(c.deltaHours) },
    points: { text: ar.deltaPoints(sign(c.deltaPoints), Math.abs(c.deltaPoints)), cls: cls(c.deltaPoints) },
  };
});

function onTabKey(event: KeyboardEvent): void {
  const i = PERIODS.indexOf(period.value);
  if (event.key === 'ArrowRight') choose(PERIODS[(i + 1) % PERIODS.length]!);
  else if (event.key === 'ArrowLeft') choose(PERIODS[(i + PERIODS.length - 1) % PERIODS.length]!);
  else return;
  event.preventDefault();
  document.getElementById(`ar-tab-${period.value}`)?.focus();
}

async function onRefresh(event: RefresherCustomEvent): Promise<void> {
  await entry.value.load();
  await event.target.complete();
}
</script>

<template>
  <IonPage>
    <AppBar :title="de.admin.arena" />
    <IonContent>
      <IonRefresher slot="fixed" @ion-refresh="onRefresh"><IonRefresherContent /></IonRefresher>
      <div class="seg" role="tablist" :aria-label="ar.periodLabel" @keydown="onTabKey">
        <button
          v-for="p in PERIODS"
          :id="`ar-tab-${p}`"
          :key="p"
          type="button"
          role="tab"
          :aria-selected="period === p"
          aria-controls="ar-panel"
          :tabindex="period === p ? 0 : -1"
          @click="choose(p)"
        >
          {{ ar.periods[p] }}
        </button>
      </div>
      <AdminBadge :loaded-at="entry.loadedAt" />

      <div id="ar-panel" role="tabpanel" :aria-labelledby="`ar-tab-${period}`">
        <SkeletonRows v-if="entry.loading && !a" :count="6" :label="de.common.loading" />
        <StateBlock v-else-if="entry.error && !a" :error="entry.error" @retry="entry.load()" />
        <p v-else-if="a && !a.installed" class="data-note">{{ ar.notInstalled }}</p>
        <StateBlock v-else-if="a && !a.recordingSince" icon="arena" :title="ar.emptyNever" />
        <template v-else-if="a">
          <nav class="period" :aria-label="ar.stepLabel">
            <button
              type="button"
              class="period__step"
              :disabled="!a.period.prev"
              :aria-label="a.period.prev ? ar.prev(a.period.prev.label) : ar.noPrev"
              @click="step(a.period.prev)"
            >
              <AppIcon name="back" />
            </button>
            <h2 class="period__label">
              {{ label.main }}<small v-if="label.sub">{{ label.sub }}</small>
            </h2>
            <button
              type="button"
              class="period__step period__step--next"
              :disabled="!a.period.next"
              :aria-label="a.period.next ? ar.next(a.period.next.label) : ar.noNext"
              @click="step(a.period.next)"
            >
              <AppIcon name="back" />
            </button>
          </nav>

          <p v-if="!a.hasData" class="data-note">{{ ar.emptyPeriod(since) }}</p>
          <template v-else>
            <div class="kpis kpis--delta">
              <div>
                <b>{{ hours(a.kpis.booked) }} h</b><span>{{ ar.booked }}</span>
                <small v-if="deltas" :class="deltas.hours.cls">{{ deltas.hours.text }}</small>
              </div>
              <div>
                <b>{{ a.kpis.utilisation }} %</b><span>{{ ar.utilisation }}</span>
                <small v-if="deltas" :class="deltas.points.cls">{{ deltas.points.text }}</small>
              </div>
              <div>
                <b>{{ hours(a.kpis.bookable) }} h</b><span>{{ ar.bookable }}</span
                ><small>{{ ar.bookableNote }}</small>
              </div>
              <div>
                <b>{{ hours(a.kpis.blocked) }} h</b><span>{{ ar.blocked }}</span
                ><small>{{ ar.blockedNote }}</small>
              </div>
            </div>
            <p v-if="a.kpis.incompleteDays > 0" class="data-note data-note--warn">
              <AppIcon name="info" size="sm" /><span>{{ ar.incomplete(a.kpis.incompleteDays) }}</span>
            </p>

            <div class="block-head">
              <h2>{{ a.period.type === 'year' ? ar.barsMonth : ar.barsDay }}</h2>
            </div>
            <ArenaBars
              :bars="a.bars"
              :dense="a.period.type === 'month'"
              :label="a.period.type === 'year' ? ar.barsMonth : ar.barsDay"
            />
            <ul class="chart-key chart-key--pad">
              <li><i class="chart-key__swatch chart-key__swatch--booked"></i>{{ ar.states.booked }}</li>
              <li><i class="chart-key__swatch"></i>{{ ar.states.free }}</li>
              <li><i class="chart-key__swatch chart-key__swatch--blocked"></i>{{ ar.states.blocked }}</li>
            </ul>

            <div class="block-head">
              <h2>{{ ar.leadTitle }}</h2>
            </div>
            <ArenaLead :leads="a.leads" />

            <template v-if="a.slots.length">
              <div class="block-head">
                <h2>{{ a.grid.type === 'states' ? ar.plan : ar.heat }}</h2>
              </div>
              <p class="block-lead">{{ a.grid.type === 'states' ? ar.planLead : ar.heatLead }}</p>
              <ArenaSlotGrid :slots="a.slots" :grid="a.grid" />
              <ul v-if="a.grid.type === 'states'" class="chart-key chart-key--pad">
                <li><i class="chart-key__swatch chart-key__swatch--booked"></i>{{ ar.states.booked }}</li>
                <li><i class="chart-key__swatch"></i>{{ ar.states.free }}</li>
                <li><i class="chart-key__swatch chart-key__swatch--blocked"></i>{{ ar.states.blocked }}</li>
                <li><i class="chart-key__swatch chart-key__swatch--unknown"></i>{{ ar.states.unknown }}</li>
                <li><i class="chart-key__swatch chart-key__swatch--future"></i>{{ ar.futureKey }}</li>
              </ul>
              <ul v-else class="chart-key chart-key--pad chart-key--scale">
                <li><i class="chart-key__swatch"></i>0 %</li>
                <li><i class="chart-key__swatch" data-l="1"></i>1–19 %</li>
                <li><i class="chart-key__swatch" data-l="2"></i>20–39 %</li>
                <li><i class="chart-key__swatch" data-l="3"></i>40–59 %</li>
                <li><i class="chart-key__swatch" data-l="4"></i>60–79 %</li>
                <li><i class="chart-key__swatch" data-l="5"></i>80–100 %</li>
              </ul>
            </template>
            <p class="data-note">{{ ar.source }}</p>
          </template>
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
}
</style>

<script setup lang="ts">
import {
  IonContent,
  IonPage,
  IonRefresher,
  IonRefresherContent,
  onIonViewWillEnter,
  type RefresherCustomEvent,
} from '@ionic/vue';
import { computed, ref, shallowRef, watch } from 'vue';
import { useRoute } from 'vue-router';
import { fetchCalendar } from '@/api/calendar';
import AppBar from '@/components/AppBar.vue';
import AppIcon from '@/components/AppIcon.vue';
import CalendarGrid from '@/components/CalendarGrid.vue';
import CalendarRow from '@/components/CalendarRow.vue';
import FavouriteButton from '@/components/FavouriteButton.vue';
import OfflineNotice from '@/components/OfflineNotice.vue';
import SkeletonRows from '@/components/SkeletonRows.vue';
import StateBlock from '@/components/StateBlock.vue';
import { useResource, type Resource } from '@/composables/useResource';
import { de } from '@/i18n/de';
import type { CalendarItem } from '@/models/calendar';
import { useNavigationStore } from '@/stores/navigation';
import { addMonths, initialDay, itemsByDay, monthLabel, monthOf } from '@/utils/calendar';
import { clubDay, formatDate, weekday } from '@/utils/dates';

/**
 * Kalender (spec §4.13.8.7): matches of the app teams + events in one month view; the list below
 * shows the selected day. `?date=YYYY-MM-DD` opens a day (Spielwochenende link, matchday push).
 */
const route = useRoute();
const nav = useNavigationStore();
const menuId = computed(() => Number(route.query.m) || 0);
const entry = computed(() => (menuId.value ? nav.entriesById.get(menuId.value) : undefined));

const today = ref(clubDay(new Date()));
const wanted = (): string | null => {
  const d = typeof route.query.date === 'string' ? route.query.date : '';
  return /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null;
};

const month = ref(monthOf(wanted() ?? today.value));
const selected = ref(wanted() ?? '');

// One cached resource per month (Ionic keeps this page alive, so switching back is instant).
const resources = new Map<string, Resource<CalendarItem[]>>();
function resourceFor(m: string): Resource<CalendarItem[]> {
  let r = resources.get(m);
  if (!r) {
    r = useResource<CalendarItem[]>((signal) => fetchCalendar(m, signal), { cacheKey: `calendar:${m}` });
    resources.set(m, r);
  }
  return r;
}
const current = shallowRef(resourceFor(month.value));

const byDay = computed(() => itemsByDay(current.value.data.value ?? []));
const dayItems = computed(() => byDay.value.get(selected.value) ?? []);
const dayHeading = computed(() => {
  const d = new Date(`${selected.value}T12:00:00Z`);
  return `${weekday(d)}, ${formatDate(d)}`;
});

async function showMonth(m: string, day: string | null = null): Promise<void> {
  month.value = m;
  current.value = resourceFor(m);
  selected.value = day ?? '';
  await current.value.load();
  if (!selected.value) selected.value = initialDay(m, byDay.value, null, today.value);
}

// Pick a day as soon as the month's data (cached or fresh) is there.
watch(byDay, () => {
  if (!selected.value) selected.value = initialDay(month.value, byDay.value, null, today.value);
});

// A new ?date= (push tap, Spielwochenende link) while the page is alive.
watch(
  () => route.query.date,
  () => {
    const d = wanted();
    if (d) void showMonth(monthOf(d), d);
  },
);

onIonViewWillEnter(() => {
  today.value = clubDay(new Date());
  void current.value.load();
});

function selectDay(day: string): void {
  if (monthOf(day) !== month.value) void showMonth(monthOf(day), day);
  else selected.value = day;
}

async function onRefresh(event: RefresherCustomEvent): Promise<void> {
  await current.value.load();
  await event.target.complete();
}

const prev = computed(() => addMonths(month.value, -1));
const next = computed(() => addMonths(month.value, 1));
</script>

<template>
  <IonPage>
    <AppBar :title="entry?.heading || de.calendar.title">
      <template #end><FavouriteButton v-if="menuId" :menu-id="menuId" /></template>
    </AppBar>
    <IonContent>
      <IonRefresher slot="fixed" @ion-refresh="onRefresh"><IonRefresherContent /></IonRefresher>
      <OfflineNotice v-if="current.stale.value" :updated-at="current.updatedAt.value" />

      <div class="cal-head">
        <button
          class="icon-btn"
          type="button"
          :aria-label="de.calendar.prevMonth(monthLabel(prev))"
          @click="showMonth(prev)"
        >
          <AppIcon name="back" class="back-ico" />
        </button>
        <h2 aria-live="polite">{{ monthLabel(month) }}</h2>
        <button
          class="icon-btn"
          type="button"
          :aria-label="de.calendar.nextMonth(monthLabel(next))"
          @click="showMonth(next)"
        >
          <AppIcon name="back" class="fwd-ico" />
        </button>
      </div>
      <CalendarGrid :month="month" :by-day="byDay" :selected="selected" :today="today" @select="selectDay" />
      <div class="cal-legend" aria-hidden="true">
        <span><i></i>{{ de.calendar.legendMatch }}</span
        ><span><i class="e"></i>{{ de.calendar.legendEvent }}</span>
      </div>

      <SkeletonRows v-if="current.loading.value" :count="3" :label="de.common.loading" />
      <StateBlock
        v-else-if="current.error.value && !current.data.value"
        :error="current.error.value"
        @retry="current.load()"
      />
      <template v-else-if="selected">
        <div class="block-head">
          <h2>{{ dayHeading }}</h2>
        </div>
        <ul v-if="dayItems.length" class="rows" role="list">
          <li v-for="item in dayItems" :key="item.key"><CalendarRow :item="item" :day="selected" /></li>
        </ul>
        <p v-else class="data-note">{{ de.calendar.emptyDay }}</p>
      </template>
    </IonContent>
  </IonPage>
</template>

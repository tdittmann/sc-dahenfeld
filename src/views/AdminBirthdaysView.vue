<script setup lang="ts">
import {
  IonContent,
  IonFooter,
  IonPage,
  IonRefresher,
  IonRefresherContent,
  onIonViewWillEnter,
  type RefresherCustomEvent,
} from '@ionic/vue';
import { computed, ref, watch } from 'vue';
import AdminBadge from '@/components/AdminBadge.vue';
import AppBar from '@/components/AppBar.vue';
import AppIcon from '@/components/AppIcon.vue';
import SearchField from '@/components/SearchField.vue';
import SkeletonRows from '@/components/SkeletonRows.vue';
import StateBlock from '@/components/StateBlock.vue';
import { de } from '@/i18n/de';
import type { Birthday } from '@/models/stats';
import { copyText } from '@/native/platform';
import { useAdminStore } from '@/stores/admin';
import { birthdayText, type Pronoun } from '@/utils/birthdayText';
import { dayDate, formatDate, formatDayMonth } from '@/utils/dates';
import { fold } from '@/utils/fold';
import { showToast } from '@/utils/toast';

/**
 * Admin: Geburtstage (spec §4.12): next birthday first, 29.02. → 28.02., instant name search.
 * Data only in memory, loaded on every visit.
 */
const admin = useAdminStore();
const bd = admin.birthdays;
const query = ref('');

onIonViewWillEnter(() => void bd.load());

/** Today's birthdays can be selected to build a congratulation text (list order). */
const selected = ref<number[]>([]);
const pronoun = ref<Pronoun>('his');
const chosen = computed(() => (bd.data?.items ?? []).filter((p) => p.days === 0 && selected.value.includes(p.id)));
const text = computed(() => birthdayText(chosen.value, pronoun.value));

// Drop selections that are no longer today after a reload (e.g. past midnight).
watch(
  () => bd.data,
  (data) => {
    const today = new Set((data?.items ?? []).filter((p) => p.days === 0).map((p) => p.id));
    selected.value = selected.value.filter((id) => today.has(id));
  },
);

function toggle(p: Birthday): void {
  const i = selected.value.indexOf(p.id);
  if (i >= 0) selected.value.splice(i, 1);
  else selected.value.push(p.id);
}

async function copy(): Promise<void> {
  await showToast((await copyText(text.value)) ? de.admin.bd.copied : de.admin.bd.copyFailed);
}

const items = computed(() => {
  const q = fold(query.value);
  const all = bd.data?.items ?? [];
  return q ? all.filter((p) => fold(p.name).includes(q)) : all;
});

function meta(p: Birthday): string {
  const parts = [formatDate(dayDate(p.birthday))];
  if (p.leapDay && p.next) parts.push(de.admin.bd.leap(p.next.slice(0, 4), formatDayMonth(dayDate(p.next))));
  parts.push(de.admin.bd.turns(p.days === 0 ? p.age : p.age + 1));
  return parts.join(' · ');
}

async function onRefresh(event: RefresherCustomEvent): Promise<void> {
  await bd.load();
  await event.target.complete();
}
</script>

<template>
  <IonPage>
    <AppBar :title="de.admin.birthdays" />
    <IonContent>
      <IonRefresher slot="fixed" @ion-refresh="onRefresh"><IonRefresherContent /></IonRefresher>
      <AdminBadge :loaded-at="bd.loadedAt" />

      <SkeletonRows v-if="bd.loading && !bd.data" :count="6" :label="de.common.loading" />
      <StateBlock v-else-if="bd.error && !bd.data" :error="bd.error" @retry="bd.load()" />
      <template v-else-if="bd.data">
        <div class="kpis">
          <div :class="{ 'is-hot': bd.data.summary.today > 0 }">
            <b>{{ bd.data.summary.today }}</b><span>{{ de.admin.bd.today }}</span>
          </div>
          <div>
            <b>{{ bd.data.summary.week }}</b><span>{{ de.admin.bd.week }}</span>
          </div>
          <div>
            <b>{{ bd.data.summary.month }}</b><span>{{ de.admin.bd.month }}</span>
          </div>
          <div>
            <b>{{ bd.data.summary.total }}</b><span>{{ de.admin.bd.total }}</span>
          </div>
        </div>
        <p v-if="!bd.data.items.length" class="data-note">{{ de.admin.bd.empty }}</p>
        <template v-else>
          <SearchField v-model="query" :label="de.admin.search" />
          <p v-if="bd.data.summary.today > 0 && !chosen.length" class="data-note bday-hint">
            {{ de.admin.bd.selectHint }}
          </p>
          <ul v-if="items.length" class="rows" role="list">
            <li v-for="p in items" :key="p.id">
              <button
                v-if="p.days === 0"
                class="row bday-pick"
                type="button"
                role="checkbox"
                :aria-checked="selected.includes(p.id)"
                :aria-label="de.admin.bd.select(p.name)"
                @click="toggle(p)"
              >
                <span class="bday-check" aria-hidden="true"><AppIcon name="check" size="sm" /></span>
                <div class="row__main">
                  <div class="row__title">
                    {{ p.name }} <span class="bday-today">{{ de.admin.bd.today }}</span>
                  </div>
                  <div class="row__meta">{{ meta(p) }}</div>
                </div>
                <div class="days">
                  {{ p.days }}<small>{{ de.admin.bd.days(p.days) }}</small>
                </div>
              </button>
              <div v-else class="row">
                <div class="row__main">
                  <div class="row__title">{{ p.name }}</div>
                  <div class="row__meta">{{ meta(p) }}</div>
                </div>
                <div class="days">
                  {{ p.days }}<small>{{ de.admin.bd.days(p.days) }}</small>
                </div>
              </div>
            </li>
          </ul>
          <p v-else class="data-note" role="status">{{ de.admin.noResult }}</p>
        </template>
      </template>
    </IonContent>
    <IonFooter v-if="chosen.length" class="bday-share">
      <p class="bday-share__label">{{ de.admin.bd.textLabel }}</p>
      <p class="bday-share__text" aria-live="polite">{{ text }}</p>
      <div
        v-if="chosen.length === 1"
        class="chips bday-share__pronoun"
        role="group"
        :aria-label="de.admin.bd.pronounLabel"
      >
        <button
          v-for="key in ['his', 'her'] as const"
          :key="key"
          type="button"
          :aria-pressed="pronoun === key"
          @click="pronoun = key"
        >
          {{ de.admin.bd.pronoun[key] }}
        </button>
      </div>
      <div class="bday-share__actions">
        <button class="btn btn--ghost" type="button" @click="selected = []">{{ de.admin.bd.clear }}</button>
        <button class="btn" type="button" @click="copy">{{ de.admin.bd.copy }}</button>
      </div>
    </IonFooter>
  </IonPage>
</template>

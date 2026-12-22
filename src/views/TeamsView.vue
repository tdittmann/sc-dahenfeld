<script setup lang="ts">
import {
  IonContent,
  IonPage,
  IonRefresher,
  IonRefresherContent,
  onIonViewWillEnter,
  type RefresherCustomEvent,
} from '@ionic/vue';
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { fetchTeams } from '@/api/teams';
import AppBar from '@/components/AppBar.vue';
import AppIcon from '@/components/AppIcon.vue';
import FavouriteButton from '@/components/FavouriteButton.vue';
import FormChips from '@/components/FormChips.vue';
import OfflineNotice from '@/components/OfflineNotice.vue';
import SkeletonRows from '@/components/SkeletonRows.vue';
import StateBlock from '@/components/StateBlock.vue';
import { useResource } from '@/composables/useResource';
import { de } from '@/i18n/de';
import type { TeamSummary } from '@/models/team';
import { useNavigationStore } from '@/stores/navigation';
import { teamMark } from '@/utils/team';

/** Mannschaften (spec §4.13.8.7): app teams with league, rank, points and last results. */
const route = useRoute();
const nav = useNavigationStore();
const menuId = computed(() => Number(route.query.m) || 0);
const entry = computed(() => (menuId.value ? nav.entriesById.get(menuId.value) : undefined));

const teams = useResource<TeamSummary[]>((signal) => fetchTeams(signal), { cacheKey: 'teams' });
onIonViewWillEnter(() => void teams.load());

const lead = computed(() => teams.data.value?.[0]);
const rest = computed(() => teams.data.value?.slice(1) ?? []);
const rankLine = (t: TeamSummary) =>
  [t.rank ? de.teams.rank(t.rank) : '', t.played ? de.teams.points(t.points) : ''].filter(Boolean).join(' · ');

async function onRefresh(event: RefresherCustomEvent): Promise<void> {
  await teams.load();
  await event.target.complete();
}
</script>

<template>
  <IonPage>
    <AppBar :title="entry?.heading || de.teams.title">
      <template #end><FavouriteButton v-if="menuId" :menu-id="menuId" /></template>
    </AppBar>
    <IonContent>
      <IonRefresher slot="fixed" @ion-refresh="onRefresh"><IonRefresherContent /></IonRefresher>
      <OfflineNotice v-if="teams.stale.value" :updated-at="teams.updatedAt.value" />

      <SkeletonRows v-if="teams.loading.value" :count="3" :label="de.common.loading" />
      <StateBlock v-else-if="teams.error.value && !teams.data.value" :error="teams.error.value" @retry="teams.load()" />
      <StateBlock v-else-if="teams.isEmpty.value" icon="users" :title="de.teams.empty" />

      <template v-else-if="lead">
        <RouterLink class="lead" :to="{ name: 'team', params: { id: lead.id } }">
          <div class="ph-split ph-split--dark" role="img" :aria-label="de.teams.noPhoto"><AppIcon name="users" /></div>
          <div class="lead__body">
            <span class="eyebrow">{{ de.teams.seasonLine(lead.season.competition, lead.season.season) }}</span>
            <h2 class="lead__title">{{ lead.label }}</h2>
            <div class="lead__stats">
              <span v-if="rankLine(lead)" class="small"
                ><b>{{ rankLine(lead) }}</b></span
              >
              <FormChips :form="lead.form" class="lead__form" />
            </div>
          </div>
        </RouterLink>
        <ul class="rows" role="list" style="border-top: 0">
          <li v-for="t in rest" :key="t.id">
            <RouterLink class="row" :to="{ name: 'team', params: { id: t.id } }">
              <div class="avatar" aria-hidden="true">{{ teamMark(t.badge, t.label) }}</div>
              <div class="row__main">
                <div class="row__title">{{ t.label }}</div>
                <div class="row__meta">
                  {{ [t.season.competition, t.rank ? de.teams.rank(t.rank) : ''].filter(Boolean).join(' · ') }}
                </div>
              </div>
              <FormChips :form="t.form.slice(-3)" />
            </RouterLink>
          </li>
        </ul>
      </template>
    </IonContent>
  </IonPage>
</template>

<style scoped>
.lead__stats {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  margin-top: var(--space-2);
}
.lead__form {
  margin-left: auto;
}
</style>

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
import AdminBadge from '@/components/AdminBadge.vue';
import AppBar from '@/components/AppBar.vue';
import AppIcon from '@/components/AppIcon.vue';
import SkeletonRows from '@/components/SkeletonRows.vue';
import StateBlock from '@/components/StateBlock.vue';
import { de } from '@/i18n/de';
import { useAdminStore } from '@/stores/admin';
import { formatNumber } from '@/utils/fold';
import { BOARDS, positions, topList, type Board } from '@/utils/stats';

/** Admin: Spielerstatistik (spec §4.12.1): KPIs, one top-10 list per chip, "Alle Spieler". */
const pl = useAdminStore().players;
const board = ref<Board>('sp');

onIonViewWillEnter(() => {
  if (!pl.data) void pl.load();
});

const top = computed(() => topList(pl.data?.items ?? [], board.value));
const ranks = computed(() => positions(top.value.map((t) => t.value)));
const value = (v: number) => (board.value === 'min' ? `${formatNumber(v)}′` : formatNumber(v));

async function onRefresh(event: RefresherCustomEvent): Promise<void> {
  await pl.load();
  await event.target.complete();
}
</script>

<template>
  <IonPage>
    <AppBar :title="de.admin.players" />
    <IonContent>
      <IonRefresher slot="fixed" @ion-refresh="onRefresh"><IonRefresherContent /></IonRefresher>
      <AdminBadge :loaded-at="pl.loadedAt" />

      <SkeletonRows v-if="pl.loading && !pl.data" :count="6" :label="de.common.loading" />
      <StateBlock v-else-if="pl.error && !pl.data" :error="pl.error" @retry="pl.load()" />
      <p v-else-if="pl.data && !pl.data.configured" class="data-note">{{ de.admin.notConfigured }}</p>
      <template v-else-if="pl.data">
        <div class="kpis">
          <div>
            <b>{{ formatNumber(pl.data.summary.players) }}</b><span>{{ de.admin.pl.players }}</span>
          </div>
          <div>
            <b>{{ formatNumber(pl.data.summary.matches) }}</b><span>{{ de.admin.pl.matches }}</span>
          </div>
          <div>
            <b>{{ formatNumber(pl.data.summary.goals) }}</b><span>{{ de.admin.pl.goals }}</span>
          </div>
          <div>
            <b>{{ formatNumber(pl.data.summary.seasons) }}</b><span>{{ de.admin.pl.seasons }}</span>
          </div>
        </div>
        <p v-if="!pl.data.items.length" class="data-note">{{ de.admin.pl.empty }}</p>
        <template v-else>
          <div class="block-head">
            <h2>{{ de.admin.pl.ranking }}</h2>
          </div>
          <div class="chips" role="group" :aria-label="de.admin.pl.chooseRanking">
            <button v-for="b in BOARDS" :key="b" type="button" :aria-pressed="board === b" @click="board = b">
              {{ de.admin.pl.boards[b] }}
            </button>
          </div>
          <ol class="rank" role="list" :aria-label="de.admin.pl.boardLabel(de.admin.pl.boards[board])">
            <li v-for="(t, i) in top" :key="t.player.id" class="rank__item">
              <span class="rank__pos">{{ ranks[i] }}</span>
              <span class="rank__name">{{ t.player.name }}</span>
              <span class="rank__val">{{ value(t.value) }}</span>
              <span class="rank__bar" aria-hidden="true"><i :style="{ '--w': `${t.width}%` }"></i></span>
            </li>
          </ol>
          <ul class="rows" role="list" style="margin-top: var(--space-4)">
            <li>
              <RouterLink class="row" :to="{ name: 'admin-players-all' }">
                <AppIcon name="users" />
                <div class="row__main">
                  <div class="row__title">{{ de.admin.pl.all }}</div>
                  <div class="row__meta">{{ de.admin.pl.allMeta }}</div>
                </div>
                <AppIcon name="chevron" class="row__chev" />
              </RouterLink>
            </li>
          </ul>
          <p class="data-note">{{ de.admin.pl.note }}</p>
        </template>
      </template>
    </IonContent>
  </IonPage>
</template>

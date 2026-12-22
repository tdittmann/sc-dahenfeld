<script setup lang="ts">
import { IonContent, IonPage, onIonViewWillEnter } from '@ionic/vue';
import { computed, ref } from 'vue';
import AdminBadge from '@/components/AdminBadge.vue';
import AppBar from '@/components/AppBar.vue';
import SearchField from '@/components/SearchField.vue';
import SkeletonRows from '@/components/SkeletonRows.vue';
import StateBlock from '@/components/StateBlock.vue';
import { de } from '@/i18n/de';
import { useAdminStore } from '@/stores/admin';
import { fold, formatNumber } from '@/utils/fold';

/** Admin: all players (career), searchable list instead of the wide website table. */
const pl = useAdminStore().players;
const query = ref('');

onIonViewWillEnter(() => {
  if (!pl.data) void pl.load();
});

const items = computed(() => {
  const q = fold(query.value);
  const all = pl.data?.items ?? [];
  return q ? all.filter((p) => fold(p.name).includes(q)) : all;
});
</script>

<template>
  <IonPage>
    <AppBar :title="de.admin.pl.all" back />
    <IonContent>
      <AdminBadge :loaded-at="pl.loadedAt" />
      <SkeletonRows v-if="pl.loading && !pl.data" :count="8" :label="de.common.loading" />
      <StateBlock v-else-if="pl.error && !pl.data" :error="pl.error" @retry="pl.load()" />
      <template v-else-if="pl.data">
        <SearchField v-model="query" :label="de.admin.pl.search" />
        <ul v-if="items.length" class="rows" role="list">
          <li v-for="p in items" :key="p.id">
            <RouterLink class="row" :to="{ name: 'person', params: { id: p.id } }">
              <div class="row__main">
                <div class="row__title">{{ p.name }}</div>
                <div class="row__meta">{{ de.admin.pl.line(p.sp, p.tore, formatNumber(p.min), p.kt) }}</div>
              </div>
            </RouterLink>
          </li>
        </ul>
        <p v-else class="data-note" role="status">{{ de.admin.pl.noResult }}</p>
      </template>
    </IonContent>
  </IonPage>
</template>

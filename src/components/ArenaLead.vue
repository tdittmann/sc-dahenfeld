<script setup lang="ts">
import { computed } from 'vue';
import { de } from '@/i18n/de';
import type { ArenaStats, LeadKey } from '@/models/stats';
import { hours } from '@/utils/arena';

/** "Wie früh wird gebucht?": one stacked bar + a row per lead-time group (spec §4.17.5). */
const props = defineProps<{ leads: ArenaStats['leads'] }>();
const KEYS: LeadKey[] = ['same', 'week', 'more'];

const known = computed(() => KEYS.reduce((n, k) => n + props.leads[k].hours, 0));
const width = (k: LeadKey) => `${((props.leads[k].hours / known.value) * 100).toFixed(1)}%`;
</script>

<template>
  <div class="pad-x">
    <template v-if="known > 0">
      <div class="lead-bar" aria-hidden="true">
        <template v-for="(k, i) in KEYS" :key="k">
          <div
            v-if="props.leads[k].hours > 0"
            class="lead-bar__part"
            :class="`lead-bar__part--lead-${i + 1}`"
            :style="{ '--w': width(k) }"
          ></div>
        </template>
      </div>
      <ul class="chart-key chart-key--rows">
        <li v-for="(k, i) in KEYS" :key="k">
          <i class="chart-key__swatch" :class="`chart-key__swatch--lead-${i + 1}`"></i
          ><span>{{ de.admin.ar.leads[k] }}</span
          ><b>{{ hours(props.leads[k].hours) }} h · {{ props.leads[k].percent }} %</b>
        </li>
      </ul>
    </template>
    <p v-else class="block-lead">{{ de.admin.ar.leadEmpty }}</p>
    <p v-if="props.leads.none > 0" class="block-lead lead-none">{{ de.admin.ar.leadNone(hours(props.leads.none)) }}</p>
  </div>
</template>

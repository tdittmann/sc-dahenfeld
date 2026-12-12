<script setup lang="ts">
import { de } from '@/i18n/de';
import type { ArenaBar } from '@/models/stats';
import { hours } from '@/utils/arena';

/**
 * Booked hours per day (week, month) or month (year): red bar on the opening-hours track, blocked
 * hours hatched on top, incomplete days dashed with "!" (mockup app/admin-arena*.html, §4.17.6).
 * Week and year fit the width; the month's 31 bars scroll sideways (dense).
 */
const props = defineProps<{ bars: ArenaBar[]; dense?: boolean; label: string }>();

const pct = (part: number, total: number) => `${total > 0 ? ((part / total) * 100).toFixed(1) : '0'}%`;
const sr = (b: ArenaBar) =>
  de.admin.ar.barSr(hours(b.booked), hours(b.total - b.blocked)) +
  (b.blocked > 0 ? de.admin.ar.barSrBlocked(hours(b.blocked)) : '') +
  (b.incomplete ? `, ${de.admin.ar.incompleteShort}` : '');
</script>

<template>
  <div class="col-chart-wrap" tabindex="0" role="region" :aria-label="props.label">
    <ol class="col-chart" :class="{ 'col-chart--dense': props.dense }">
      <template v-for="b in props.bars" :key="b.date">
        <li v-if="b.gap" class="is-gap">
          <b>–</b><span class="col-chart__track"></span
          ><small
            >{{ b.label }}<span class="visually-hidden">: {{ de.admin.ar.barNoData }}</span></small
          >
        </li>
        <li v-else :class="{ 'is-incomplete': b.incomplete }">
          <b>{{ hours(b.booked) }}</b>
          <span class="col-chart__track" :title="`${b.title}: ${sr(b)}`">
            <span class="col-chart__blocked" :style="{ '--p': pct(b.blocked, b.total) }"></span>
            <span class="col-chart__bar" :style="{ '--p': pct(b.booked, b.total) }"></span>
          </span>
          <small
            >{{ b.label
            }}<span v-if="b.incomplete" class="col-chart__flag" :title="de.admin.ar.incompleteShort" aria-hidden="true"
              >!</span
            ><span class="visually-hidden">: {{ sr(b) }}</span></small
          >
        </li>
      </template>
    </ol>
  </div>
</template>

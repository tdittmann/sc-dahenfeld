<script setup lang="ts">
import { computed, ref } from 'vue';
import { de } from '@/i18n/de';
import type { ArenaStats, SlotState } from '@/models/stats';
import { dayMonth, slotEnd } from '@/utils/arena';

/**
 * Slot grid (spec §4.17.6a): rows = half hours, columns = the 7 days (week: slot states, like the
 * website's Belegungsplan) or Mo–So (month/year: share booked, 5 shades). Fits the phone width
 * without sideways scrolling. Tapping a cell shows its exact value above the grid; every cell also
 * carries its value as text for screen readers.
 */
const props = defineProps<{ slots: string[]; grid: ArenaStats['grid'] }>();

interface Cell {
  key: string;
  text: string;
  tip: string;
  cls: string | null;
  level: number;
}
interface Column {
  key: string;
  short: string;
  long: string;
  sub: string | null;
}

const ar = de.admin.ar;
const STATE_CLASS: Record<SlotState, string | null> = {
  booked: null,
  free: null,
  blocked: 'is-blocked',
  unknown: 'is-unknown',
  future: 'is-future',
};

const columns = computed<Column[]>(() =>
  props.grid.type === 'states'
    ? props.grid.days.map((d) => ({
        key: d.date,
        short: ar.weekdays[d.weekday - 1] ?? '',
        long: `${ar.weekdaysLong[d.weekday - 1] ?? ''}, ${dayMonth(d.date)}`,
        sub: `${Number(d.date.slice(8, 10))}.`,
      }))
    : ar.weekdays.map((w, i) => ({ key: w, short: w, long: ar.weekdaysLong[i] ?? w, sub: null })),
);

const rows = computed(() =>
  props.slots.map((slot) => {
    const range = `${slot}–${slotEnd(slot)}`;
    let cells: Cell[];
    if (props.grid.type === 'states') {
      cells = props.grid.days.map((d) => {
        const day = `${ar.weekdays[d.weekday - 1] ?? ''} ${dayMonth(d.date)}`;
        if (d.gap)
          return {
            key: d.date,
            text: ar.barNoData,
            tip: `${day} ${range} · ${ar.barNoData}`,
            cls: 'is-future',
            level: 0,
          };
        const st: SlotState = d.states[slot] ?? 'unknown';
        const text = ar.states[st];
        return {
          key: d.date,
          text,
          tip: ar.stateCell(day, range, text),
          cls: STATE_CLASS[st],
          level: st === 'booked' ? 5 : 0,
        };
      });
    } else {
      const bySlot = props.grid.cells.filter((c) => c.slot === slot);
      cells = ar.weekdays.map((_, i) => {
        const c = bySlot.find((x) => x.weekday === i + 1);
        const day = ar.weekdaysLong[i] ?? '';
        if (!c || c.percent === null)
          return { key: String(i), text: '–', tip: ar.heatCellEmpty(day, range), cls: null, level: 0 };
        return {
          key: String(i),
          text: `${c.percent} %`,
          tip: ar.heatCell(day, range, c.percent, c.booked, c.known),
          cls: null,
          level: c.level,
        };
      });
    }
    return { slot, range, full: slot.endsWith(':00'), cells };
  }),
);

const selected = ref<string | null>(null);
const tip = ref<string>(ar.tapHint);
function pick(rowSlot: string, cell: Cell): void {
  selected.value = `${rowSlot}|${cell.key}`;
  tip.value = cell.tip;
}
</script>

<template>
  <div>
    <p class="slot-tip" aria-hidden="true">{{ tip }}</p>
    <div class="slot-grid-wrap" role="region" :aria-label="props.grid.type === 'states' ? ar.plan : ar.heat">
      <table class="slot-grid">
        <thead>
          <tr>
            <td></td>
            <th v-for="c in columns" :key="c.key" scope="col">
              <abbr :title="c.long">{{ c.short }}</abbr><small v-if="c.sub">{{ c.sub }}</small>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in rows" :key="r.slot">
            <th scope="row">
              {{ r.full ? r.slot : ''
              }}<span class="visually-hidden">{{ r.full ? `–${slotEnd(r.slot)}` : r.range }}</span>
            </th>
            <td
              v-for="c in r.cells"
              :key="c.key"
              :class="[c.cls, { 'is-sel': selected === `${r.slot}|${c.key}` }]"
              :data-l="c.level || undefined"
              @click="pick(r.slot, c)"
            >
              <span class="visually-hidden">{{ c.text }}</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

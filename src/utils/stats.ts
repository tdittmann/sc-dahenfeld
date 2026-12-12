import type { PlayerStat } from '@/models/stats';

export type Board = 'sp' | 'tore' | 'min' | 'kt' | 's11' | 'ein';
export const BOARDS: Board[] = ['sp', 'tore', 'min', 'kt', 's11', 'ein'];

/** Top list of one column: no zero values, ties by name; `width` = bar length in % of the leader. */
export function topList(
  players: PlayerStat[],
  key: Board,
  size = 10,
): { player: PlayerStat; value: number; width: number }[] {
  const sorted = players
    .filter((p) => p[key] > 0)
    .sort((a, b) => b[key] - a[key] || a.name.localeCompare(b.name, 'de'))
    .slice(0, size);
  const max = sorted[0]?.[key] ?? 0;
  return sorted.map((p) => ({ player: p, value: p[key], width: max ? Math.round((p[key] / max) * 100) : 0 }));
}

/** Rank positions of a sorted list with ties ("1, 2, 2, 4"). */
export function positions(values: number[]): number[] {
  return values.map((v) => values.indexOf(v) + 1);
}

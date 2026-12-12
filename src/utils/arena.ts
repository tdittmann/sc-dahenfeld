import { formatNumber } from './fold';

/** Hours like the website: "40,5", "121". */
export const hours = (h: number): string => formatNumber(h, h % 1 === 0 ? 0 : 1);

/** "17:30" → "18:00" (slots are half hours). */
export function slotEnd(slot: string): string {
  const [h = 0, m = 0] = slot.split(':').map(Number);
  const total = h * 60 + m + 30;
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

/** Sign for a change: "+", "−" (minus sign) or "±". */
export const sign = (n: number): string => (n > 0 ? '+' : n < 0 ? '−' : '±');

/** "14.12." from "2026-12-14". */
export const dayMonth = (date: string): string => `${date.slice(8, 10)}.${date.slice(5, 7)}.`;

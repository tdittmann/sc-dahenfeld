/** Lower case without accents ("Müller" → "muller"), like the server's name search. */
export function fold(value: string): string {
  return value.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss').toLowerCase().trim();
}

/** German number format: 1.436 / 1,62 */
export const formatNumber = (n: number, digits = 0): string =>
  n.toLocaleString('de-DE', { minimumFractionDigits: digits, maximumFractionDigits: digits });

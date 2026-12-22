/** Shape of GET scdstats/arena (com_scd_stats 1.5.0), trimmed to 2 slots. */

export const SLOTS = ['17:00', '17:30'];
export const days = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20'];
export const weekJson = {
  installed: true,
  recordingSince: '2026-11-30',
  hasData: true,
  period: {
    type: 'week',
    start: '2026-12-14',
    end: '2026-12-20',
    running: true,
    label: 'KW 51 · 14.–20.12.2026',
    sub: null,
    prev: { date: '2026-12-07', label: 'KW 50' },
    next: null,
  },
  slots: SLOTS,
  dayHours: 1,
  kpis: { booked: 40.5, bookable: 92.5, blocked: 4, utilisation: 44, days: 7, incompleteDays: 1 },
  comparison: {
    from: '2026-12-07',
    to: '2026-12-13',
    partial: false,
    label: 'KW 50',
    booked: 42,
    utilisation: 43,
    deltaHours: -1.5,
    deltaPoints: 1,
  },
  bars: days.map((d, i) => ({
    date: d,
    label: `Mo ${d.slice(8)}.12.`,
    title: d,
    booked: i === 3 ? 0.5 : 1,
    blocked: 0,
    total: 1,
    incomplete: i === 3,
    gap: false,
  })),
  leads: {
    same: { hours: 10.5, percent: 26 },
    week: { hours: 17, percent: 42 },
    more: { hours: 13, percent: 32 },
    none: 0,
  },
  grid: {
    type: 'states',
    days: days.map((d, i) => ({
      date: d,
      weekday: i + 1,
      gap: false,
      states: { '17:00': i === 2 ? 'blocked' : 'booked', '17:30': i === 3 ? 'unknown' : 'free' },
    })),
  },
};
export const monthJson = {
  ...weekJson,
  period: { ...weekJson.period, type: 'month', label: 'Dezember 2026', sub: 'bis heute', prev: null },
  comparison: null,
  grid: {
    type: 'heat',
    cells: SLOTS.flatMap((slot) =>
      [1, 2, 3, 4, 5, 6, 7].map((w) => ({
        slot,
        weekday: w,
        booked: w === 1 ? 2 : 0,
        known: w === 7 ? 0 : 3,
        percent: w === 7 ? null : w === 1 ? 67 : 0,
        level: w === 1 ? 4 : 0,
      })),
    ),
  },
};

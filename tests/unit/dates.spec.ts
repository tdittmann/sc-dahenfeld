import { describe, expect, it } from 'vitest';
import { clubDay, dateBlock, formatDateTime, formatNewsDate, weekendLabel } from '@/utils/dates';

describe('dates (Europe/Berlin)', () => {
  it('formats in club time, whatever the input offset', () => {
    // 23:30 UTC on 12 Dec = 00:30 on 13 Dec in Germany
    expect(clubDay('2026-12-12T23:30:00Z')).toBe('2026-12-13');
    expect(formatDateTime('2026-12-12T09:12:00Z')).toBe('Sa, 12.12.2026, 10:12 Uhr');
    expect(dateBlock('2026-12-12T09:12:00Z')).toEqual({ day: '12', month: 'Dez' });
  });

  it('labels the Spielwochenende heading', () => {
    expect(weekendLabel(['2026-12-13T12:15:00+01:00', '2026-12-13T14:30:00+01:00'])).toBe('So, 13.12.');
    expect(weekendLabel(['2026-12-12T15:00:00+01:00', '2026-12-13T14:30:00+01:00'])).toBe('Sa/So, 12.–13.12.');
    expect(weekendLabel(['2026-10-31T15:00:00+01:00', '2026-11-01T14:30:00+01:00'])).toBe('Sa/So, 31.10.–01.11.');
    expect(weekendLabel([])).toBe('');
  });

  it('uses Heute / Gestern for recent news', () => {
    const now = new Date('2026-12-12T15:00:00Z');
    expect(formatNewsDate('2026-12-12T09:12:00Z', now)).toBe('Heute, 10:12 Uhr');
    expect(formatNewsDate('2026-12-11T17:05:00Z', now)).toBe('Gestern, 18:05 Uhr');
    expect(formatNewsDate('2026-12-09T10:00:00Z', now)).toBe('Mi, 09.12.2026');
  });
});

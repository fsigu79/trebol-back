import { describe, expect, it } from 'vitest';
import { STATS_TIME_ZONE, lastMonths, monthKey, toStats } from './quote-request-stats.js';

describe('Estadísticas de solicitudes', () => {
  it('cuenta el mes con la hora de Ecuador, no la UTC', () => {
    // 1 de enero 03:00 UTC = 31 de diciembre 22:00 en Guayaquil.
    expect(monthKey(new Date('2027-01-01T03:00:00Z'), STATS_TIME_ZONE)).toBe('2026-12');
    expect(monthKey(new Date('2027-01-01T05:00:00Z'), STATS_TIME_ZONE)).toBe('2027-01');
  });

  it('da los últimos meses en orden, cruzando el año', () => {
    expect(lastMonths(new Date('2027-02-10T12:00:00Z'), 6, STATS_TIME_ZONE)).toEqual([
      '2026-09',
      '2026-10',
      '2026-11',
      '2026-12',
      '2027-01',
      '2027-02',
    ]);
  });

  it('completa con ceros los meses sin solicitudes e ignora los de fuera', () => {
    const stats = toStats(['2026-11', '2026-12'], {
      byMonth: [
        { month: '2026-12', type: 'quote', requests: 3 },
        { month: '2026-12', type: 'contact', requests: 1 },
        { month: '2026-10', type: 'quote', requests: 9 },
      ],
      topProducts: [],
      topCountries: [],
      importsFromEcuador: { yes: 0, no: 0 },
    });
    expect(stats.months).toEqual([
      { month: '2026-11', quote: 0, contact: 0 },
      { month: '2026-12', quote: 3, contact: 1 },
    ]);
  });
});

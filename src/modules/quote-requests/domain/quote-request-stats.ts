import type { QuoteRequestType } from './quote-request.js';

/** Zona horaria del negocio: los meses se cuentan con la fecha de Ecuador, no la UTC. */
export const STATS_TIME_ZONE = 'America/Guayaquil';
/** Meses que muestra el dashboard, contando el actual. */
export const STATS_MONTHS = 6;
/** Cuántos productos y países entran en cada ranking. */
export const STATS_TOP_LIMIT = 5;

/** Solicitudes de un tipo en un mes ('YYYY-MM', en la zona del negocio). */
export interface QuoteRequestMonthCount {
  month: string;
  type: QuoteRequestType;
  requests: number;
}

/** Un producto y en cuántas cotizaciones aparece. */
export interface RequestedProduct {
  productId: string;
  /** El nombre con que se pidió más recientemente. */
  name: string;
  requests: number;
}

export interface CountryCount {
  /** ISO 3166-1 alfa-2. */
  country: string;
  requests: number;
}

/** Lo que el repositorio agrega desde `fromMonth` (incluido). */
export interface QuoteRequestActivity {
  byMonth: QuoteRequestMonthCount[];
  /** Solo cotizaciones, productos que siguen en el catálogo; los que más se piden primero. */
  topProducts: RequestedProduct[];
  /** Los que más escriben primero. */
  topCountries: CountryCount[];
  importsFromEcuador: { yes: number; no: number };
}

export interface QuoteRequestActivityQuery {
  /** 'YYYY-MM': primer mes incluido. */
  fromMonth: string;
  timeZone: string;
  limit: number;
}

/** Un mes del gráfico, con ceros si no llegó nada. */
export interface MonthlyRequests {
  month: string;
  quote: number;
  contact: number;
}

/** Respuesta de GET /quote-requests/stats. */
export interface QuoteRequestStats {
  /** Del más antiguo al actual; siempre `STATS_MONTHS` meses. */
  months: MonthlyRequests[];
  topProducts: RequestedProduct[];
  topCountries: CountryCount[];
  importsFromEcuador: { yes: number; no: number };
}

const monthFormat = (timeZone: string) =>
  new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit' });

/** 'YYYY-MM' de una fecha en esa zona horaria. */
export function monthKey(date: Date, timeZone: string): string {
  const parts = monthFormat(timeZone).formatToParts(date);
  const year = parts.find((p) => p.type === 'year')!.value;
  const month = parts.find((p) => p.type === 'month')!.value;
  return `${year}-${month}`;
}

/** Los `count` meses que terminan en el de `now`, del más antiguo al actual. */
export function lastMonths(now: Date, count: number, timeZone: string): string[] {
  const [year, month] = monthKey(now, timeZone).split('-').map(Number);
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(Date.UTC(year, month - 1 - (count - 1 - i), 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  });
}

/** Completa los meses sin solicitudes con ceros, en orden. */
export function toStats(months: string[], activity: QuoteRequestActivity): QuoteRequestStats {
  const byMonth = new Map(months.map((month) => [month, { month, quote: 0, contact: 0 }]));
  for (const { month, type, requests } of activity.byMonth) {
    const row = byMonth.get(month);
    if (row) row[type] += requests;
  }
  return {
    months: [...byMonth.values()],
    topProducts: activity.topProducts,
    topCountries: activity.topCountries,
    importsFromEcuador: activity.importsFromEcuador,
  };
}

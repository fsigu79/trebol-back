import type { QuoteRequestType } from './quote-request.js';

/** Business time zone: months are counted by the Ecuador date, not UTC. */
export const STATS_TIME_ZONE = 'America/Guayaquil';
/** Months the dashboard shows, including the current one. */
export const STATS_MONTHS = 6;
/** How many products and countries make each ranking. */
export const STATS_TOP_LIMIT = 5;

/** Requests of one type in a month ('YYYY-MM', in the business time zone). */
export interface QuoteRequestMonthCount {
  month: string;
  type: QuoteRequestType;
  requests: number;
}

/** A product and how many quotes it appears in. */
export interface RequestedProduct {
  productId: string;
  /** The name it was most recently requested under. */
  name: string;
  requests: number;
}

export interface CountryCount {
  /** ISO 3166-1 alpha-2. */
  country: string;
  requests: number;
}

/** What the repository aggregates from `fromMonth` (inclusive). */
export interface QuoteRequestActivity {
  byMonth: QuoteRequestMonthCount[];
  /** Quotes only, products still in the catalog; most requested first. */
  topProducts: RequestedProduct[];
  /** Those who write the most first. */
  topCountries: CountryCount[];
  importsFromEcuador: { yes: number; no: number };
}

export interface QuoteRequestActivityQuery {
  /** 'YYYY-MM': first month included. */
  fromMonth: string;
  timeZone: string;
  limit: number;
}

/** One month of the chart, with zeros if nothing came in. */
export interface MonthlyRequests {
  month: string;
  quote: number;
  contact: number;
}

/** Response of GET /quote-requests/stats. */
export interface QuoteRequestStats {
  /** Oldest to current; always `STATS_MONTHS` months. */
  months: MonthlyRequests[];
  topProducts: RequestedProduct[];
  topCountries: CountryCount[];
  importsFromEcuador: { yes: number; no: number };
}

const monthFormat = (timeZone: string) =>
  new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit' });

/** 'YYYY-MM' of a date in that time zone. */
export function monthKey(date: Date, timeZone: string): string {
  const parts = monthFormat(timeZone).formatToParts(date);
  const year = parts.find((p) => p.type === 'year')!.value;
  const month = parts.find((p) => p.type === 'month')!.value;
  return `${year}-${month}`;
}

/** The `count` months ending in the one of `now`, oldest to current. */
export function lastMonths(now: Date, count: number, timeZone: string): string[] {
  const [year, month] = monthKey(now, timeZone).split('-').map(Number);
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(Date.UTC(year, month - 1 - (count - 1 - i), 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  });
}

/** Fills months without requests with zeros, in order. */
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

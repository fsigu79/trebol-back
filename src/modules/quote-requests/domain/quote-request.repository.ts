import type {
  NewQuoteRequest,
  QuoteRequest,
  QuoteRequestCounts,
  QuoteRequestItem,
  QuoteRequestStatus,
  QuoteRequestSummary,
  QuoteRequestType,
  QuoteRequestTypeCounts,
} from './quote-request.js';
import type { QuoteRequestActivity, QuoteRequestActivityQuery } from './quote-request-stats.js';

export interface QuoteRequestQuery {
  /** No status: all. */
  status?: QuoteRequestStatus;
  /** No type: all. */
  type?: QuoteRequestType;
  /** From 1. */
  page: number;
  pageSize: number;
}

export interface QuoteRequestPage {
  /** The requested page, newest to oldest. */
  items: QuoteRequestSummary[];
  /** Total with the status and type filters. */
  total: number;
  /** By status, unfiltered. */
  counts: QuoteRequestCounts;
  /** By type, unfiltered. */
  typeCounts: QuoteRequestTypeCounts;
}

/** Persistence port for requests (quotes and contact messages). */
export interface QuoteRequestRepository {
  /** Saves it with status 'new' and its products in that order (in a transaction; 'contact' has no products). */
  create(request: NewQuoteRequest, items: QuoteRequestItem[]): Promise<QuoteRequest>;
  list(query: QuoteRequestQuery): Promise<QuoteRequestPage>;
  findById(id: string): Promise<QuoteRequest | null>;
  /** Null if it doesn't exist. */
  updateStatus(id: string, status: QuoteRequestStatus): Promise<QuoteRequest | null>;
  /** False if it didn't exist. Its products are deleted in cascade. */
  delete(id: string): Promise<boolean>;
  /** Totals by month and type, top products and countries, from `fromMonth`. */
  activity(query: QuoteRequestActivityQuery): Promise<QuoteRequestActivity>;
}

export const QUOTE_REQUEST_REPOSITORY = Symbol('QUOTE_REQUEST_REPOSITORY');

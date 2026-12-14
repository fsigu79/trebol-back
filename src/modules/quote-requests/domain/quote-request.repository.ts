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
  /** Sin estado: todas. */
  status?: QuoteRequestStatus;
  /** Sin tipo: todas. */
  type?: QuoteRequestType;
  /** Desde 1. */
  page: number;
  pageSize: number;
}

export interface QuoteRequestPage {
  /** La página pedida, de la más reciente a la más antigua. */
  items: QuoteRequestSummary[];
  /** Total con los filtros de estado y tipo. */
  total: number;
  /** Por estado, sin filtro. */
  counts: QuoteRequestCounts;
  /** Por tipo, sin filtro. */
  typeCounts: QuoteRequestTypeCounts;
}

/** Puerto de persistencia de solicitudes (cotizaciones y mensajes de contacto). */
export interface QuoteRequestRepository {
  /** La guarda con estado 'new' y sus productos en ese orden (en una transacción; 'contact' va sin productos). */
  create(request: NewQuoteRequest, items: QuoteRequestItem[]): Promise<QuoteRequest>;
  list(query: QuoteRequestQuery): Promise<QuoteRequestPage>;
  findById(id: string): Promise<QuoteRequest | null>;
  /** Null si no existe. */
  updateStatus(id: string, status: QuoteRequestStatus): Promise<QuoteRequest | null>;
  /** False si no existía. Sus productos se borran en cascada. */
  delete(id: string): Promise<boolean>;
  /** Totales por mes y tipo, productos y países más pedidos, desde `fromMonth`. */
  activity(query: QuoteRequestActivityQuery): Promise<QuoteRequestActivity>;
}

export const QUOTE_REQUEST_REPOSITORY = Symbol('QUOTE_REQUEST_REPOSITORY');

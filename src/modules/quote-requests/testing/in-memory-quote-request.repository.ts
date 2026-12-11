import { randomUUID } from 'node:crypto';
import {
  QUOTE_REQUEST_STATUSES,
  QUOTE_REQUEST_TYPES,
  formatQuoteReference,
  type NewQuoteRequest,
  type QuoteRequest,
  type QuoteRequestCounts,
  type QuoteRequestTypeCounts,
  type QuoteRequestItem,
  type QuoteRequestStatus,
} from '../domain/quote-request.js';
import type {
  QuoteRequestPage,
  QuoteRequestQuery,
  QuoteRequestRepository,
} from '../domain/quote-request.repository.js';
import type { ProductCatalog, QuotableProduct } from '../domain/product-catalog.port.js';

/** Para pruebas (unitarias y e2e): mismo contrato que el repositorio Drizzle. */
export class InMemoryQuoteRequestRepository implements QuoteRequestRepository {
  readonly quotes = new Map<string, QuoteRequest>();
  /** Reloj para fijar `createdAt` en las pruebas de orden. */
  now: () => Date = () => new Date();
  /** Como la identity de Postgres: correlativo que no se reutiliza al borrar. */
  private lastNumber = 0;

  async create(request: NewQuoteRequest, items: QuoteRequestItem[]) {
    const now = this.now();
    const number = ++this.lastNumber;
    const quote: QuoteRequest = {
      ...request,
      id: randomUUID(),
      number,
      reference: formatQuoteReference(number),
      status: 'new',
      createdAt: now,
      updatedAt: now,
      itemCount: items.length,
      items: structuredClone(items),
    };
    this.quotes.set(quote.id, quote);
    return structuredClone(quote);
  }

  async list({ status, type, page, pageSize }: QuoteRequestQuery): Promise<QuoteRequestPage> {
    const all = [...this.quotes.values()];
    const filtered = all
      .filter((q) => (!status || q.status === status) && (!type || q.type === type))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    const counts = Object.fromEntries(
      QUOTE_REQUEST_STATUSES.map((s) => [s, all.filter((q) => q.status === s).length]),
    ) as QuoteRequestCounts;
    const typeCounts = Object.fromEntries(
      QUOTE_REQUEST_TYPES.map((t) => [t, all.filter((q) => q.type === t).length]),
    ) as QuoteRequestTypeCounts;
    const items = filtered
      .slice((page - 1) * pageSize, page * pageSize)
      .map(({ items: _items, ...summary }) => structuredClone(summary));
    return { items, total: filtered.length, counts, typeCounts };
  }

  async findById(id: string) {
    const quote = this.quotes.get(id);
    return quote ? structuredClone(quote) : null;
  }

  async updateStatus(id: string, status: QuoteRequestStatus) {
    const current = this.quotes.get(id);
    if (!current) return null;
    const updated = { ...current, status, updatedAt: new Date() };
    this.quotes.set(id, updated);
    return structuredClone(updated);
  }

  async delete(id: string) {
    return this.quotes.delete(id);
  }
}

/** Catálogo fijo: solo "existen publicados" los productos agregados a `published`. */
export class InMemoryProductCatalog implements ProductCatalog {
  readonly published = new Map<string, QuotableProduct>();

  add(product: QuotableProduct): this {
    this.published.set(product.id, product);
    return this;
  }

  async findPublished(ids: string[]) {
    return ids.flatMap((id) => {
      const p = this.published.get(id);
      return p ? [{ ...p }] : [];
    });
  }
}

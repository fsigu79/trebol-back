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
import type { ProductCatalog, QuotableProduct, QuotedProductReference } from '../domain/product-catalog.port.js';
import {
  monthKey,
  type QuoteRequestActivity,
  type QuoteRequestActivityQuery,
} from '../domain/quote-request-stats.js';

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

  async activity({ fromMonth, timeZone, limit }: QuoteRequestActivityQuery): Promise<QuoteRequestActivity> {
    const inWindow = [...this.quotes.values()]
      .map((q) => ({ q, month: monthKey(q.createdAt, timeZone) }))
      .filter(({ month }) => month >= fromMonth);
    const tally = <K>(keys: K[]) => {
      const counts = new Map<K, number>();
      for (const key of keys) counts.set(key, (counts.get(key) ?? 0) + 1);
      return counts;
    };
    const byMonth = [...tally(inWindow.map(({ q, month }) => `${month}|${q.type}`))].map(([key, requests]) => {
      const [month, type] = key.split('|') as [string, QuoteRequest['type']];
      return { month, type, requests };
    });
    // Por producto: en cuántas solicitudes aparece (una vez por solicitud), con su último nombre.
    const names = new Map<string, string>();
    const productKeys: string[] = [];
    for (const { q } of [...inWindow].sort((a, b) => a.q.createdAt.getTime() - b.q.createdAt.getTime())) {
      if (q.type !== 'quote') continue;
      for (const id of new Set(q.items.flatMap((i) => (i.productId ? [i.productId] : [])))) {
        productKeys.push(id);
        names.set(id, q.items.find((i) => i.productId === id)!.productName);
      }
    }
    const byCount = <T extends { requests: number }>(a: T, b: T) => b.requests - a.requests;
    return {
      byMonth,
      topProducts: [...tally(productKeys)]
        .map(([productId, requests]) => ({ productId, name: names.get(productId)!, requests }))
        .sort(byCount)
        .slice(0, limit),
      topCountries: [...tally(inWindow.map(({ q }) => q.country))]
        .map(([country, requests]) => ({ country, requests }))
        .sort(byCount)
        .slice(0, limit),
      importsFromEcuador: {
        yes: inWindow.filter(({ q }) => q.importsFromEcuador).length,
        no: inWindow.filter(({ q }) => !q.importsFromEcuador).length,
      },
    };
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

  /** Ficha actual de los productos de `published` (publicados, con opciones vacías salvo `references`). */
  readonly references = new Map<string, QuotedProductReference>();

  async findReferences(ids: string[]): Promise<QuotedProductReference[]> {
    return ids.flatMap((id) => {
      const custom = this.references.get(id);
      if (custom) return [structuredClone(custom)];
      return this.published.has(id)
        ? [{ id, isPublished: true, imageUrl: null, colors: [], stemLengths: [], boxes: [], specs: [] }]
        : [];
    });
  }
}

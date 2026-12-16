import { randomInt, randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import {
  contactWithProducts,
  formatQuoteReference,
  noProducts,
  productsUnavailable,
  quoteRequestNotFound,
  uniqueInOrder,
  type NewQuoteRequest,
  type QuoteRequest,
  type QuoteRequestContact,
  type QuoteRequestCounts,
  type QuoteRequestDetail,
  type QuoteRequestItem,
  type QuoteRequestStatus,
  type QuoteRequestSummary,
  type QuoteRequestType,
  type QuoteRequestTypeCounts,
} from '../domain/quote-request.js';
import {
  QUOTE_REQUEST_REPOSITORY,
  type QuoteRequestQuery,
  type QuoteRequestRepository,
} from '../domain/quote-request.repository.js';
import { PRODUCT_CATALOG, type ProductCatalog } from '../domain/product-catalog.port.js';
import {
  STATS_MONTHS,
  STATS_TIME_ZONE,
  STATS_TOP_LIMIT,
  lastMonths,
  toStats,
  type QuoteRequestStats,
} from '../domain/quote-request-stats.js';

/** Lo que envía el formulario del sitio: tipo, contacto, productos elegidos y el campo trampa. */
export interface QuoteRequestInput extends QuoteRequestContact {
  /** 'quote' (por defecto) exige productos; 'contact' va sin productos. */
  type?: QuoteRequestType;
  /** Ids de productos, en el orden elegido (puede traer repetidos). Vacío en 'contact'. */
  productIds: string[];
  /** Campo oculto (honeypot): una persona lo deja vacío; si viene con texto, es un bot. */
  website?: string;
}

/** Respuesta del envío: lo mínimo para confirmar. */
export interface SubmittedQuoteRequest {
  id: string;
  createdAt: Date;
  /** Correlativo de la solicitud. */
  number: number;
  /** Referencia para mostrar al cliente, p. ej. TR-00004. */
  reference: string;
}

/**
 * Público. Formulario "Get Your Quote" (type 'quote'): valida que cada producto siga publicado
 * y guarda la solicitud con una copia de nombre, slug y categoría de cada uno.
 * Formulario "Contact Us" (type 'contact'): guarda el mensaje sin productos.
 */
@Injectable()
export class SubmitQuoteRequestUseCase {
  constructor(
    @Inject(QUOTE_REQUEST_REPOSITORY) private readonly quotes: QuoteRequestRepository,
    @Inject(PRODUCT_CATALOG) private readonly catalog: ProductCatalog,
  ) {}

  async execute(input: QuoteRequestInput): Promise<SubmittedQuoteRequest> {
    // Bot: se le responde como si todo hubiera salido bien, pero no se guarda nada.
    if (input.website?.trim()) {
      const number = randomInt(1, 100_000);
      return { id: randomUUID(), createdAt: new Date(), number, reference: formatQuoteReference(number) };
    }

    const type = input.type ?? 'quote';
    const ids = uniqueInOrder(input.productIds);
    const items = type === 'contact' ? this.noItems(ids) : await this.quotableItems(ids);

    const request: NewQuoteRequest = {
      type,
      firstName: input.firstName,
      lastName: input.lastName,
      company: input.company,
      email: input.email,
      country: input.country,
      phone: input.phone,
      importsFromEcuador: input.importsFromEcuador,
      message: input.message,
    };
    const saved = await this.quotes.create(request, items);
    return { id: saved.id, createdAt: saved.createdAt, number: saved.number, reference: saved.reference };
  }

  /** Mensaje de contacto: no lleva productos. */
  private noItems(ids: string[]): QuoteRequestItem[] {
    if (ids.length) throw contactWithProducts();
    return [];
  }

  /** Cotización: al menos un producto, y todos publicados (si no, 422 con los que faltan). */
  private async quotableItems(ids: string[]): Promise<QuoteRequestItem[]> {
    if (!ids.length) throw noProducts();
    const published = new Map((await this.catalog.findPublished(ids)).map((p) => [p.id, p]));
    const unavailable = ids.filter((id) => !published.has(id));
    if (unavailable.length) throw productsUnavailable(unavailable);
    return ids.map((id) => {
      const p = published.get(id)!;
      return { productId: p.id, productName: p.name, productSlug: p.slug, categoryName: p.categoryName };
    });
  }
}

export interface QuoteRequestListView {
  items: QuoteRequestSummary[];
  total: number;
  page: number;
  pageSize: number;
  counts: QuoteRequestCounts;
  typeCounts: QuoteRequestTypeCounts;
}

/** Admin: listado paginado, de la más reciente a la más antigua, con cuántas hay por estado y por tipo. */
@Injectable()
export class ListQuoteRequestsUseCase {
  constructor(@Inject(QUOTE_REQUEST_REPOSITORY) private readonly quotes: QuoteRequestRepository) {}

  async execute(query: QuoteRequestQuery): Promise<QuoteRequestListView> {
    const { items, total, counts, typeCounts } = await this.quotes.list(query);
    return { items, total, page: query.page, pageSize: query.pageSize, counts, typeCounts };
  }
}

/** A cada producto pedido le agrega su ficha actual del catálogo (null si ya no existe). */
async function withProductReferences(quote: QuoteRequest, catalog: ProductCatalog): Promise<QuoteRequestDetail> {
  const ids = uniqueInOrder(quote.items.flatMap((item) => (item.productId ? [item.productId] : [])));
  const references = new Map((await catalog.findReferences(ids)).map((p) => [p.id, p]));
  return {
    ...quote,
    items: quote.items.map((item) => ({
      ...item,
      product: (item.productId && references.get(item.productId)) || null,
    })),
  };
}

/** Admin: una solicitud con la ficha actual de cada producto pedido. */
@Injectable()
export class GetQuoteRequestUseCase {
  constructor(
    @Inject(QUOTE_REQUEST_REPOSITORY) private readonly quotes: QuoteRequestRepository,
    @Inject(PRODUCT_CATALOG) private readonly catalog: ProductCatalog,
  ) {}

  async execute(id: string): Promise<QuoteRequestDetail> {
    const quote = await this.quotes.findById(id);
    if (!quote) throw quoteRequestNotFound();
    return withProductReferences(quote, this.catalog);
  }
}

/**
 * Admin: mueve la solicitud entre 'new', 'in_progress' y 'closed' (en cualquier sentido).
 * Responde igual que GET, con la ficha de los productos, para que el admin la reemplace tal cual.
 */
@Injectable()
export class UpdateQuoteRequestStatusUseCase {
  constructor(
    @Inject(QUOTE_REQUEST_REPOSITORY) private readonly quotes: QuoteRequestRepository,
    @Inject(PRODUCT_CATALOG) private readonly catalog: ProductCatalog,
  ) {}

  async execute(id: string, status: QuoteRequestStatus): Promise<QuoteRequestDetail> {
    const quote = await this.quotes.updateStatus(id, status);
    if (!quote) throw quoteRequestNotFound();
    return withProductReferences(quote, this.catalog);
  }
}

@Injectable()
export class DeleteQuoteRequestUseCase {
  constructor(@Inject(QUOTE_REQUEST_REPOSITORY) private readonly quotes: QuoteRequestRepository) {}

  async execute(id: string): Promise<void> {
    if (!(await this.quotes.delete(id))) throw quoteRequestNotFound();
  }
}

/** Resumen para el dashboard del admin: últimos meses, productos y países que más piden. */
@Injectable()
export class GetQuoteRequestStatsUseCase {
  constructor(@Inject(QUOTE_REQUEST_REPOSITORY) private readonly quotes: QuoteRequestRepository) {}

  async execute(now: Date = new Date()): Promise<QuoteRequestStats> {
    const months = lastMonths(now, STATS_MONTHS, STATS_TIME_ZONE);
    const activity = await this.quotes.activity({
      fromMonth: months[0],
      timeZone: STATS_TIME_ZONE,
      limit: STATS_TOP_LIMIT,
    });
    return toStats(months, activity);
  }
}

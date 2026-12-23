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
import { QUOTE_NOTIFIER, type QuoteNotifier } from '../domain/quote-notifier.port.js';
import {
  STATS_MONTHS,
  STATS_TIME_ZONE,
  STATS_TOP_LIMIT,
  lastMonths,
  toStats,
  type QuoteRequestStats,
} from '../domain/quote-request-stats.js';

/** What the site form sends: type, contact, chosen products and the trap field. */
export interface QuoteRequestInput extends QuoteRequestContact {
  /** 'quote' (default) requires products; 'contact' has no products. */
  type?: QuoteRequestType;
  /** Product ids, in the chosen order (may include duplicates). Empty for 'contact'. */
  productIds: string[];
  /** Hidden field (honeypot): a person leaves it empty; if it has text, it's a bot. */
  website?: string;
}

/** Submit response: the minimum to confirm. */
export interface SubmittedQuoteRequest {
  id: string;
  createdAt: Date;
  /** Sequential number of the request. */
  number: number;
  /** Reference to show the customer, e.g. TR-00004. */
  reference: string;
}

/**
 * Public. "Get Your Quote" form (type 'quote'): checks that each product is still published
 * and stores the request with a copy of each one's name, slug and category. Then emails it
 * to the recipients picked in Settings › Email (bots excepted).
 * "Contact Us" form (type 'contact'): stores the message without products.
 */
@Injectable()
export class SubmitQuoteRequestUseCase {
  constructor(
    @Inject(QUOTE_REQUEST_REPOSITORY) private readonly quotes: QuoteRequestRepository,
    @Inject(PRODUCT_CATALOG) private readonly catalog: ProductCatalog,
    @Inject(QUOTE_NOTIFIER) private readonly notifier: QuoteNotifier,
  ) {}

  async execute(input: QuoteRequestInput): Promise<SubmittedQuoteRequest> {
    // Bot: respond as if everything went fine, but store nothing.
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
    // In the background: the customer doesn't wait for the email (nor sees if it fails).
    void this.notifier.notifyNew(saved).catch(() => undefined);
    return { id: saved.id, createdAt: saved.createdAt, number: saved.number, reference: saved.reference };
  }

  /** Contact message: no products. */
  private noItems(ids: string[]): QuoteRequestItem[] {
    if (ids.length) throw contactWithProducts();
    return [];
  }

  /** Quote: at least one product, all published (otherwise 422 with the missing ones). */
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

/** Admin: paginated list, newest to oldest, with how many there are by status and by type. */
@Injectable()
export class ListQuoteRequestsUseCase {
  constructor(@Inject(QUOTE_REQUEST_REPOSITORY) private readonly quotes: QuoteRequestRepository) {}

  async execute(query: QuoteRequestQuery): Promise<QuoteRequestListView> {
    const { items, total, counts, typeCounts } = await this.quotes.list(query);
    return { items, total, page: query.page, pageSize: query.pageSize, counts, typeCounts };
  }
}

/** Adds the current catalog details to each requested product (null if it no longer exists). */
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

/** Admin: a request with the current details of each requested product. */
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
 * Admin: moves the request between 'new', 'in_progress' and 'closed' (in any direction).
 * Responds like GET, with the product details, so the admin can replace it as-is.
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

/** Admin dashboard summary: last months, top products and countries. */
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

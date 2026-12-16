import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, count, countDistinct, desc, eq, isNotNull, sql } from 'drizzle-orm';
import type { Database } from '../../../shared/infrastructure/database/database.js';
import {
  quoteRequestItems,
  quoteRequests,
} from '../../../shared/infrastructure/database/schema.js';
import {
  QUOTE_REQUEST_STATUSES,
  QUOTE_REQUEST_TYPES,
  formatQuoteReference,
  type NewQuoteRequest,
  type QuoteRequest,
  type QuoteRequestCounts,
  type QuoteRequestItem,
  type QuoteRequestStatus,
  type QuoteRequestSummary,
  type QuoteRequestTypeCounts,
} from '../domain/quote-request.js';
import type {
  QuoteRequestPage,
  QuoteRequestQuery,
  QuoteRequestRepository,
} from '../domain/quote-request.repository.js';
import type {
  QuoteRequestActivity,
  QuoteRequestActivityQuery,
} from '../domain/quote-request-stats.js';

type QuoteRow = typeof quoteRequests.$inferSelect;

@Injectable()
export class DrizzleQuoteRequestRepository implements QuoteRequestRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  /** How many products each request has, without loading them. */
  private readonly itemCount = sql<number>`(
    select count(*)::int from ${quoteRequestItems}
    where ${quoteRequestItems.quoteRequestId} = ${quoteRequests.id}
  )`;

  async create(request: NewQuoteRequest, items: QuoteRequestItem[]): Promise<QuoteRequest> {
    const row = await this.db.transaction(async (tx) => {
      const [saved] = await tx.insert(quoteRequests).values(request).returning();
      if (items.length) {
        await tx
          .insert(quoteRequestItems)
          .values(items.map((item, position) => ({ ...item, quoteRequestId: saved.id, position })));
      }
      return saved;
    });
    return toQuote(row, items);
  }

  async list({ status, type, page, pageSize }: QuoteRequestQuery): Promise<QuoteRequestPage> {
    const where = and(
      status ? eq(quoteRequests.status, status) : undefined,
      type ? eq(quoteRequests.type, type) : undefined,
    );
    const [rows, [{ total }], byStatus, byType] = await Promise.all([
      this.db
        .select({ quote: quoteRequests, itemCount: this.itemCount })
        .from(quoteRequests)
        .where(where)
        .orderBy(desc(quoteRequests.createdAt), desc(quoteRequests.id))
        .limit(pageSize)
        .offset((page - 1) * pageSize),
      this.db.select({ total: count() }).from(quoteRequests).where(where),
      this.db
        .select({ status: quoteRequests.status, n: count() })
        .from(quoteRequests)
        .groupBy(quoteRequests.status),
      this.db
        .select({ type: quoteRequests.type, n: count() })
        .from(quoteRequests)
        .groupBy(quoteRequests.type),
    ]);
    const counts = Object.fromEntries(QUOTE_REQUEST_STATUSES.map((s) => [s, 0])) as QuoteRequestCounts;
    for (const { status: s, n } of byStatus) counts[s] = n;
    const typeCounts = Object.fromEntries(QUOTE_REQUEST_TYPES.map((t) => [t, 0])) as QuoteRequestTypeCounts;
    for (const { type: t, n } of byType) typeCounts[t] = n;
    return {
      items: rows.map(({ quote, itemCount }) => toSummary(quote, itemCount)),
      total,
      counts,
      typeCounts,
    };
  }

  async findById(id: string): Promise<QuoteRequest | null> {
    const [row] = await this.db.select().from(quoteRequests).where(eq(quoteRequests.id, id));
    if (!row) return null;
    const items = await this.db
      .select({
        productId: quoteRequestItems.productId,
        productName: quoteRequestItems.productName,
        productSlug: quoteRequestItems.productSlug,
        categoryName: quoteRequestItems.categoryName,
      })
      .from(quoteRequestItems)
      .where(eq(quoteRequestItems.quoteRequestId, id))
      .orderBy(asc(quoteRequestItems.position));
    return toQuote(row, items);
  }

  async updateStatus(id: string, status: QuoteRequestStatus): Promise<QuoteRequest | null> {
    const [row] = await this.db
      .update(quoteRequests)
      .set({ status, updatedAt: new Date() })
      .where(eq(quoteRequests.id, id))
      .returning({ id: quoteRequests.id });
    return row ? this.findById(id) : null;
  }

  async delete(id: string): Promise<boolean> {
    const [row] = await this.db
      .delete(quoteRequests)
      .where(eq(quoteRequests.id, id))
      .returning({ id: quoteRequests.id });
    return !!row;
  }

  async activity({ fromMonth, timeZone, limit }: QuoteRequestActivityQuery): Promise<QuoteRequestActivity> {
    // Month in business time. Grouped by position (group by 1, 2) because the zone is passed as a
    // parameter and Postgres doesn't recognize two parameterized expressions as the same.
    const month = sql<string>`to_char(${quoteRequests.createdAt} at time zone ${timeZone}, 'YYYY-MM')`;
    const inWindow = sql`to_char(${quoteRequests.createdAt} at time zone ${timeZone}, 'YYYY-MM') >= ${fromMonth}`;
    const requests = count();
    const [byMonth, topProducts, topCountries, importers] = await Promise.all([
      this.db
        .select({ month, type: quoteRequests.type, requests })
        .from(quoteRequests)
        .where(inWindow)
        .groupBy(sql`1`, sql`2`),
      this.db
        .select({
          productId: sql<string>`${quoteRequestItems.productId}`,
          // The name from the most recent request that asked for it.
          name: sql<string>`(array_agg(${quoteRequestItems.productName} order by ${quoteRequests.createdAt} desc))[1]`,
          requests: countDistinct(quoteRequestItems.quoteRequestId),
        })
        .from(quoteRequestItems)
        .innerJoin(quoteRequests, eq(quoteRequestItems.quoteRequestId, quoteRequests.id))
        .where(and(inWindow, eq(quoteRequests.type, 'quote'), isNotNull(quoteRequestItems.productId)))
        .groupBy(quoteRequestItems.productId)
        .orderBy(desc(countDistinct(quoteRequestItems.quoteRequestId)), asc(quoteRequestItems.productId))
        .limit(limit),
      this.db
        .select({ country: quoteRequests.country, requests })
        .from(quoteRequests)
        .where(inWindow)
        .groupBy(quoteRequests.country)
        .orderBy(desc(requests), asc(quoteRequests.country))
        .limit(limit),
      this.db
        .select({ imports: quoteRequests.importsFromEcuador, requests })
        .from(quoteRequests)
        .where(inWindow)
        .groupBy(quoteRequests.importsFromEcuador),
    ]);
    return {
      byMonth,
      topProducts,
      topCountries,
      importsFromEcuador: {
        yes: importers.find((r) => r.imports)?.requests ?? 0,
        no: importers.find((r) => !r.imports)?.requests ?? 0,
      },
    };
  }
}

function toSummary(row: QuoteRow, itemCount: number): QuoteRequestSummary {
  return {
    id: row.id,
    number: row.number,
    reference: formatQuoteReference(row.number),
    type: row.type,
    firstName: row.firstName,
    lastName: row.lastName,
    company: row.company,
    email: row.email,
    country: row.country,
    phone: row.phone,
    importsFromEcuador: row.importsFromEcuador,
    message: row.message,
    status: row.status,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    itemCount,
  };
}

function toQuote(row: QuoteRow, items: QuoteRequestItem[]): QuoteRequest {
  return { ...toSummary(row, items.length), items };
}

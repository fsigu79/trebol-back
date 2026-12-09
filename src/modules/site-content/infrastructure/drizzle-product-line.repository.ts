import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { asc, count, eq, sql } from 'drizzle-orm';
import type { Database } from '../../../shared/infrastructure/database/database.js';
import {
  productLines,
  siteSections,
} from '../../../shared/infrastructure/database/schema.js';
import {
  PRODUCT_LINES_SECTION_KEY,
  type ProductLine,
  type ProductLineContent,
  type ProductLinesHeader,
} from '../domain/product-line.js';
import type {
  ProductLineChanges,
  ProductLineRepository,
  ProductLinesHeaderRepository,
} from '../domain/product-line.repository.js';

type Row = typeof productLines.$inferSelect;

@Injectable()
export class DrizzleProductLineRepository implements ProductLineRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async list(): Promise<ProductLine[]> {
    const rows = await this.db
      .select()
      .from(productLines)
      .orderBy(asc(productLines.position), asc(productLines.createdAt));
    return rows.map(toLine);
  }

  async findById(id: string): Promise<ProductLine | null> {
    const [row] = await this.db.select().from(productLines).where(eq(productLines.id, id));
    return row ? toLine(row) : null;
  }

  async count(): Promise<number> {
    const [{ total }] = await this.db.select({ total: count() }).from(productLines);
    return total;
  }

  async create(content: ProductLineContent): Promise<ProductLine> {
    const [row] = await this.db
      .insert(productLines)
      .values({
        name: content.name,
        href: content.href,
        linkLabel: content.linkLabel,
        isActive: content.isActive,
        position: sql`(select coalesce(max(${productLines.position}) + 1, 0) from ${productLines})`,
      })
      .returning();
    return toLine(row);
  }

  async update(id: string, changes: ProductLineChanges): Promise<ProductLine | null> {
    const [row] = await this.db
      .update(productLines)
      .set({ ...changes, updatedAt: new Date() })
      .where(eq(productLines.id, id))
      .returning();
    return row ? toLine(row) : null;
  }

  async delete(id: string): Promise<ProductLine | null> {
    const [row] = await this.db.delete(productLines).where(eq(productLines.id, id)).returning();
    return row ? toLine(row) : null;
  }

  async reorder(orderedIds: string[]): Promise<ProductLine[]> {
    await this.db.transaction(async (tx) => {
      for (const [position, id] of orderedIds.entries()) {
        await tx.update(productLines).set({ position }).where(eq(productLines.id, id));
      }
    });
    return this.list();
  }
}

/** Título y descripción de la sección, como JSON en site_sections ('home.product-lines'). */
@Injectable()
export class DrizzleProductLinesHeaderRepository implements ProductLinesHeaderRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async find(): Promise<ProductLinesHeader | null> {
    const [row] = await this.db
      .select()
      .from(siteSections)
      .where(eq(siteSections.key, PRODUCT_LINES_SECTION_KEY));
    if (!row) return null;
    const stored = row.content as Partial<ProductLinesHeader>;
    return stored.title && stored.text ? { title: stored.title, text: stored.text } : null;
  }

  async save(header: ProductLinesHeader): Promise<ProductLinesHeader> {
    const content = { title: header.title, text: header.text };
    await this.db
      .insert(siteSections)
      .values({ key: PRODUCT_LINES_SECTION_KEY, content })
      .onConflictDoUpdate({ target: siteSections.key, set: { content, updatedAt: new Date() } });
    return content;
  }
}

function toLine(row: Row): ProductLine {
  return {
    id: row.id,
    position: row.position,
    isActive: row.isActive,
    name: row.name,
    href: row.href,
    linkLabel: row.linkLabel,
    imageKey: row.imageKey,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

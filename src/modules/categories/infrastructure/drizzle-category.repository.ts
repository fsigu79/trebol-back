import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, eq, isNull, sql } from 'drizzle-orm';
import type { Database } from '../../../shared/infrastructure/database/database.js';
import {
  foreignKeyViolation,
  uniqueViolation,
} from '../../../shared/infrastructure/database/pg-errors.js';
import {
  categories,
  categorySections,
  products,
} from '../../../shared/infrastructure/database/schema.js';
import {
  categoryInUse,
  duplicateCategory,
  duplicateSection,
  sectionNotFound,
  type Category,
  type CategorySection,
} from '../domain/category.js';
import type { CategoryRepository } from '../domain/category.repository.js';

type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];

@Injectable()
export class DrizzleCategoryRepository implements CategoryRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  private query() {
    return this.db
      .select({
        id: categories.id,
        name: categories.name,
        isActive: categories.isActive,
        sectionId: categories.sectionId,
        position: categories.position,
        createdAt: categories.createdAt,
        updatedAt: categories.updatedAt,
        productCount: sql<number>`(select count(*) from ${products} where ${products.categoryId} = ${categories.id})::int`,
      })
      .from(categories);
  }

  private sectionQuery() {
    return this.db
      .select({
        id: categorySections.id,
        name: categorySections.name,
        position: categorySections.position,
        createdAt: categorySections.createdAt,
        updatedAt: categorySections.updatedAt,
        categoryCount: sql<number>`(select count(*) from ${categories} where ${categories.sectionId} = ${categorySections.id})::int`,
      })
      .from(categorySections);
  }

  /** Position after the last category of the section. */
  private async nextPosition(db: Database | Tx, sectionId: string | null): Promise<number> {
    const [row] = await db
      .select({ next: sql<number>`coalesce(max(${categories.position}) + 1, 0)::int` })
      .from(categories)
      .where(sectionId ? eq(categories.sectionId, sectionId) : isNull(categories.sectionId));
    return row?.next ?? 0;
  }

  /** Maps Postgres errors of a category write to domain errors. */
  private categoryWriteError(error: unknown): unknown {
    if (uniqueViolation(error)) return duplicateCategory();
    if (foreignKeyViolation(error)) return sectionNotFound();
    return error;
  }

  list(): Promise<Category[]> {
    // Section order, then position within it; categories without a section last, by name.
    return this.query()
      .leftJoin(categorySections, eq(categorySections.id, categories.sectionId))
      .orderBy(
        sql`${categorySections.position} asc nulls last`,
        asc(categorySections.name),
        sql`case when ${categories.sectionId} is null then 0 else ${categories.position} end`,
        asc(sql`lower(${categories.name})`),
      );
  }

  async findById(id: string): Promise<Category | null> {
    const [row] = await this.query().where(eq(categories.id, id));
    return row ?? null;
  }

  async create(name: string, sectionId: string | null): Promise<Category> {
    try {
      const position = await this.nextPosition(this.db, sectionId);
      const [row] = await this.db.insert(categories).values({ name, sectionId, position }).returning();
      return { ...row, productCount: 0 };
    } catch (error) {
      throw this.categoryWriteError(error);
    }
  }

  async update(
    id: string,
    { name, sectionId }: { name: string; sectionId: string | null },
  ): Promise<Category | null> {
    const current = await this.findById(id);
    if (!current) return null;
    try {
      const moved = current.sectionId !== sectionId;
      const position = moved ? await this.nextPosition(this.db, sectionId) : current.position;
      await this.db
        .update(categories)
        .set({ name, sectionId, position, updatedAt: new Date() })
        .where(eq(categories.id, id));
      return this.findById(id);
    } catch (error) {
      throw this.categoryWriteError(error);
    }
  }

  async setActive(id: string, isActive: boolean): Promise<Category | null> {
    const [row] = await this.db
      .update(categories)
      .set({ isActive, updatedAt: new Date() })
      .where(eq(categories.id, id))
      .returning({ id: categories.id });
    return row ? this.findById(id) : null;
  }

  async delete(id: string): Promise<boolean> {
    try {
      const rows = await this.db
        .delete(categories)
        .where(eq(categories.id, id))
        .returning({ id: categories.id });
      return rows.length > 0;
    } catch (error) {
      if (foreignKeyViolation(error)) throw categoryInUse();
      throw error;
    }
  }

  async reorder(sectionId: string | null, ids: string[]): Promise<void> {
    await this.db.transaction(async (tx) => {
      for (const [position, id] of ids.entries()) {
        await tx
          .update(categories)
          .set({ position })
          .where(
            and(
              eq(categories.id, id),
              sectionId ? eq(categories.sectionId, sectionId) : isNull(categories.sectionId),
            ),
          );
      }
    });
  }

  // ---- Sections ----

  listSections(): Promise<CategorySection[]> {
    return this.sectionQuery().orderBy(asc(categorySections.position), asc(categorySections.name));
  }

  async findSectionById(id: string): Promise<CategorySection | null> {
    const [row] = await this.sectionQuery().where(eq(categorySections.id, id));
    return row ?? null;
  }

  async createSection(name: string): Promise<CategorySection> {
    try {
      const [{ next }] = await this.db
        .select({ next: sql<number>`coalesce(max(${categorySections.position}) + 1, 0)::int` })
        .from(categorySections);
      const [row] = await this.db
        .insert(categorySections)
        .values({ name, position: next })
        .returning();
      return { ...row, categoryCount: 0 };
    } catch (error) {
      if (uniqueViolation(error)) throw duplicateSection();
      throw error;
    }
  }

  async renameSection(id: string, name: string): Promise<CategorySection | null> {
    try {
      const [row] = await this.db
        .update(categorySections)
        .set({ name, updatedAt: new Date() })
        .where(eq(categorySections.id, id))
        .returning({ id: categorySections.id });
      return row ? this.findSectionById(id) : null;
    } catch (error) {
      if (uniqueViolation(error)) throw duplicateSection();
      throw error;
    }
  }

  async deleteSection(id: string): Promise<boolean> {
    // The foreign key leaves its categories without a section (on delete set null).
    const rows = await this.db
      .delete(categorySections)
      .where(eq(categorySections.id, id))
      .returning({ id: categorySections.id });
    return rows.length > 0;
  }

  async reorderSections(ids: string[]): Promise<void> {
    await this.db.transaction(async (tx) => {
      for (const [position, id] of ids.entries()) {
        await tx.update(categorySections).set({ position }).where(eq(categorySections.id, id));
      }
    });
  }
}

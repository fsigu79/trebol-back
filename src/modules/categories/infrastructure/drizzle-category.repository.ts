import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { asc, eq, sql } from 'drizzle-orm';
import type { Database } from '../../../shared/infrastructure/database/database.js';
import {
  foreignKeyViolation,
  uniqueViolation,
} from '../../../shared/infrastructure/database/pg-errors.js';
import { categories, products } from '../../../shared/infrastructure/database/schema.js';
import { categoryInUse, duplicateCategory, type Category } from '../domain/category.js';
import type { CategoryRepository } from '../domain/category.repository.js';

@Injectable()
export class DrizzleCategoryRepository implements CategoryRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  private query() {
    return this.db
      .select({
        id: categories.id,
        name: categories.name,
        isActive: categories.isActive,
        createdAt: categories.createdAt,
        updatedAt: categories.updatedAt,
        productCount: sql<number>`(select count(*) from ${products} where ${products.categoryId} = ${categories.id})::int`,
      })
      .from(categories);
  }

  list(): Promise<Category[]> {
    return this.query().orderBy(asc(sql`lower(${categories.name})`));
  }

  async findById(id: string): Promise<Category | null> {
    const [row] = await this.query().where(eq(categories.id, id));
    return row ?? null;
  }

  async create(name: string): Promise<Category> {
    try {
      const [row] = await this.db.insert(categories).values({ name }).returning();
      return { ...row, productCount: 0 };
    } catch (error) {
      if (uniqueViolation(error)) throw duplicateCategory();
      throw error;
    }
  }

  async rename(id: string, name: string): Promise<Category | null> {
    try {
      const [row] = await this.db
        .update(categories)
        .set({ name, updatedAt: new Date() })
        .where(eq(categories.id, id))
        .returning({ id: categories.id });
      return row ? this.findById(id) : null;
    } catch (error) {
      if (uniqueViolation(error)) throw duplicateCategory();
      throw error;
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
}

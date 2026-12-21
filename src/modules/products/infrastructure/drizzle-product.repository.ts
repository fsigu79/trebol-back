import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, eq, getTableName, inArray, sql } from 'drizzle-orm';
import type { Database } from '../../../shared/infrastructure/database/database.js';
import {
  foreignKeyViolation,
  uniqueViolation,
} from '../../../shared/infrastructure/database/pg-errors.js';
import {
  boxTypes,
  categories,
  colors,
  productBoxes,
  productColors,
  productImages,
  products,
  productSpecs,
  productStemLengths,
  stemLengths,
} from '../../../shared/infrastructure/database/schema.js';
import {
  slugTaken,
  unknownBoxType,
  unknownCategory,
  unknownColor,
  unknownStemLength,
  type Product,
  type ProductBox,
  type ProductColor,
  type ProductContent,
  type ProductImage,
  type ProductOptions,
  type ProductSpec,
  type ProductStemLength,
} from '../domain/product.js';
import type { ProductRepository } from '../domain/product.repository.js';

type ProductRow = typeof products.$inferSelect & {
  categoryName: string | null;
  categoryActive: boolean | null;
};
type ImageRow = typeof productImages.$inferSelect;
type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

/** Each product's options, already in order. */
interface Relations {
  images: ImageRow[];
  colors: ProductColor[];
  stemLengths: ProductStemLength[];
  boxes: ProductBox[];
  specs: ProductSpec[];
}

@Injectable()
export class DrizzleProductRepository implements ProductRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  /** Products with their category name. */
  private select() {
    return this.db
      .select({ product: products, categoryName: categories.name, categoryActive: categories.isActive })
      .from(products)
      .leftJoin(categories, eq(products.categoryId, categories.id));
  }

  async list(): Promise<Product[]> {
    const rows = await this.select().orderBy(asc(products.position), asc(products.createdAt));
    return this.withRelations(rows.map(flatten));
  }

  async findById(id: string): Promise<Product | null> {
    const [row] = await this.select().where(eq(products.id, id));
    return row ? (await this.withRelations([flatten(row)]))[0] : null;
  }

  async findByIds(ids: string[]): Promise<Product[]> {
    if (!ids.length) return [];
    const rows = await this.select().where(inArray(products.id, ids));
    return this.withRelations(rows.map(flatten));
  }

  async findBySlug(slug: string): Promise<Product | null> {
    const [row] = await this.select().where(eq(products.slug, slug));
    return row ? (await this.withRelations([flatten(row)]))[0] : null;
  }

  async create(content: ProductContent, options: ProductOptions): Promise<Product> {
    const id = await withReferenceCheck(() =>
      this.db.transaction(async (tx) => {
        const [row] = await tx
          .insert(products)
          .values({
            name: content.name,
            slug: content.slug,
            subtitle: content.subtitle,
            description: content.description,
            longDescription: content.longDescription,
            isActive: content.isActive,
            isBestSeller: content.isBestSeller,
            categoryId: content.categoryId,
            position: sql`(select coalesce(max(${products.position}) + 1, 0) from ${products})`,
          })
          .returning({ id: products.id });
        await replaceOptions(tx, row.id, options);
        return row.id;
      }),
    );
    return (await this.findById(id))!;
  }

  async update(
    id: string,
    changes: Partial<ProductContent>,
    options: Partial<ProductOptions> = {},
  ): Promise<Product | null> {
    const found = await withReferenceCheck(() =>
      this.db.transaction(async (tx) => {
        const [row] = await tx
          .update(products)
          .set({ ...changes, updatedAt: new Date() })
          .where(eq(products.id, id))
          .returning({ id: products.id });
        if (!row) return false;
        await replaceOptions(tx, id, options);
        return true;
      }),
    );
    return found ? this.findById(id) : null;
  }

  async delete(id: string): Promise<Product | null> {
    // Photos are read first: the cascading delete removes them from the database.
    const current = await this.findById(id);
    if (!current) return null;
    const [row] = await this.db.delete(products).where(eq(products.id, id)).returning();
    return row ? current : null;
  }

  async reorder(orderedIds: string[]): Promise<Product[]> {
    await this.db.transaction(async (tx) => {
      for (const [position, id] of orderedIds.entries()) {
        await tx.update(products).set({ position }).where(eq(products.id, id));
      }
    });
    return this.list();
  }

  async addImage(productId: string, key: string): Promise<Product | null> {
    const added = await this.db.transaction(async (tx) => {
      // Locks the product: two simultaneous uploads don't get the same position.
      const [owner] = await tx
        .select({ id: products.id })
        .from(products)
        .where(eq(products.id, productId))
        .for('update');
      if (!owner) return false;
      const [{ next }] = await tx
        .select({ next: sql<number>`coalesce(max(${productImages.position}) + 1, 0)::int` })
        .from(productImages)
        .where(eq(productImages.productId, productId));
      await tx.insert(productImages).values({ productId, position: next, imageKey: key });
      return true;
    });
    return added ? this.touch(productId) : null;
  }

  async removeImage(productId: string, imageId: string): Promise<ProductImage | null> {
    return this.db.transaction(async (tx) => {
      const [row] = await tx
        .delete(productImages)
        .where(and(eq(productImages.id, imageId), eq(productImages.productId, productId)))
        .returning();
      if (!row) return null;
      // Compacts the remaining positions (0, 1, 2…) so the main photo stays at 0.
      const rest = await tx
        .select({ id: productImages.id })
        .from(productImages)
        .where(eq(productImages.productId, productId))
        .orderBy(asc(productImages.position), asc(productImages.createdAt));
      for (const [position, { id }] of rest.entries()) {
        await tx.update(productImages).set({ position }).where(eq(productImages.id, id));
      }
      await tx.update(products).set({ updatedAt: new Date() }).where(eq(products.id, productId));
      return toImage(row);
    });
  }

  async reorderImages(productId: string, orderedImageIds: string[]): Promise<Product | null> {
    await this.db.transaction(async (tx) => {
      for (const [position, id] of orderedImageIds.entries()) {
        await tx
          .update(productImages)
          .set({ position })
          .where(and(eq(productImages.id, id), eq(productImages.productId, productId)));
      }
    });
    return this.touch(productId);
  }

  private async touch(productId: string): Promise<Product | null> {
    const [row] = await this.db
      .update(products)
      .set({ updatedAt: new Date() })
      .where(eq(products.id, productId))
      .returning({ id: products.id });
    return row ? this.findById(productId) : null;
  }

  /** Photos, options and specifications of all products in five queries (not one per product). */
  private async withRelations(rows: ProductRow[]): Promise<Product[]> {
    if (!rows.length) return [];
    const ids = rows.map((r) => r.id);
    const [images, colorRows, lengthRows, boxRows, specRows] = await Promise.all([
      this.db
        .select()
        .from(productImages)
        .where(inArray(productImages.productId, ids))
        .orderBy(asc(productImages.position), asc(productImages.createdAt)),
      this.db
        .select({
          productId: productColors.productId,
          id: colors.id,
          name: colors.name,
          hex: colors.hex,
          isActive: colors.isActive,
        })
        .from(productColors)
        .innerJoin(colors, eq(colors.id, productColors.colorId))
        .where(inArray(productColors.productId, ids))
        .orderBy(asc(productColors.position)),
      this.db
        .select({
          productId: productStemLengths.productId,
          id: stemLengths.id,
          label: stemLengths.label,
          detail: stemLengths.detail,
          isActive: stemLengths.isActive,
        })
        .from(productStemLengths)
        .innerJoin(stemLengths, eq(stemLengths.id, productStemLengths.stemLengthId))
        .where(inArray(productStemLengths.productId, ids))
        .orderBy(asc(productStemLengths.position)),
      this.db
        .select({
          productId: productBoxes.productId,
          boxTypeId: boxTypes.id,
          name: boxTypes.name,
          detail: boxTypes.detail,
          isActive: boxTypes.isActive,
          stemsPerBox: productBoxes.stemsPerBox,
          stemsPerBunch: productBoxes.stemsPerBunch,
        })
        .from(productBoxes)
        .innerJoin(boxTypes, eq(boxTypes.id, productBoxes.boxTypeId))
        .where(inArray(productBoxes.productId, ids))
        .orderBy(asc(productBoxes.position)),
      this.db
        .select({ productId: productSpecs.productId, label: productSpecs.label, value: productSpecs.value })
        .from(productSpecs)
        .where(inArray(productSpecs.productId, ids))
        .orderBy(asc(productSpecs.position)),
    ]);
    const byProduct = new Map<string, Relations>(
      ids.map((id) => [id, { images: [], colors: [], stemLengths: [], boxes: [], specs: [] }]),
    );
    for (const image of images) byProduct.get(image.productId)!.images.push(image);
    for (const { productId, ...color } of colorRows) byProduct.get(productId)!.colors.push(color);
    for (const { productId, ...length } of lengthRows) {
      byProduct.get(productId)!.stemLengths.push(length);
    }
    for (const { productId, ...box } of boxRows) byProduct.get(productId)!.boxes.push(box);
    for (const { productId, ...spec } of specRows) byProduct.get(productId)!.specs.push(spec);
    return rows.map((row) => toProduct(row, byProduct.get(row.id)!));
  }
}

/** Each list present replaces the product's current one, with `position` following its order. */
async function replaceOptions(
  tx: Transaction,
  productId: string,
  options: Partial<ProductOptions>,
): Promise<void> {
  if (options.colorIds) {
    await tx.delete(productColors).where(eq(productColors.productId, productId));
    if (options.colorIds.length) {
      await tx
        .insert(productColors)
        .values(options.colorIds.map((colorId, position) => ({ productId, colorId, position })));
    }
  }
  if (options.stemLengthIds) {
    await tx.delete(productStemLengths).where(eq(productStemLengths.productId, productId));
    if (options.stemLengthIds.length) {
      await tx.insert(productStemLengths).values(
        options.stemLengthIds.map((stemLengthId, position) => ({ productId, stemLengthId, position })),
      );
    }
  }
  if (options.boxes) {
    await tx.delete(productBoxes).where(eq(productBoxes.productId, productId));
    if (options.boxes.length) {
      await tx.insert(productBoxes).values(
        options.boxes.map((box, position) => ({
          productId,
          boxTypeId: box.boxTypeId,
          stemsPerBox: box.stemsPerBox,
          stemsPerBunch: box.stemsPerBunch ?? null,
          position,
        })),
      );
    }
  }
  if (options.specs) {
    await tx.delete(productSpecs).where(eq(productSpecs.productId, productId));
    if (options.specs.length) {
      await tx.insert(productSpecs).values(
        options.specs.map((spec, position) => ({ productId, label: spec.label, value: spec.value, position })),
      );
    }
  }
}

function flatten(row: {
  product: typeof products.$inferSelect;
  categoryName: string | null;
  categoryActive: boolean | null;
}): ProductRow {
  return { ...row.product, categoryName: row.categoryName, categoryActive: row.categoryActive };
}

/**
 * The selected category or option doesn't exist (or was deleted while the product was being edited):
 * the foreign key rejects it and here it's translated according to the table being written.
 * If another product took the slug at the same time (race with the prior check), the unique index answers.
 */
async function withReferenceCheck<T>(write: () => Promise<T>): Promise<T> {
  try {
    return await write();
  } catch (error) {
    if (uniqueViolation(error)?.constraint === 'pro_slug_idx') throw slugTaken();
    const fk = foreignKeyViolation(error);
    if (!fk) throw error;
    if (fk.table === getTableName(productColors)) throw unknownColor();
    if (fk.table === getTableName(productStemLengths)) throw unknownStemLength();
    if (fk.table === getTableName(productBoxes)) throw unknownBoxType();
    throw unknownCategory();
  }
}

function toImage(row: ImageRow): ProductImage {
  return { id: row.id, key: row.imageKey, position: row.position };
}

function toProduct(row: ProductRow, relations: Relations): Product {
  return {
    id: row.id,
    position: row.position,
    isActive: row.isActive,
    isBestSeller: row.isBestSeller,
    name: row.name,
    slug: row.slug,
    subtitle: row.subtitle,
    description: row.description,
    longDescription: row.longDescription,
    categoryId: row.categoryId,
    category:
      row.categoryId && row.categoryName
        ? { id: row.categoryId, name: row.categoryName, isActive: row.categoryActive ?? true }
        : null,
    images: relations.images.map(toImage),
    colors: relations.colors,
    stemLengths: relations.stemLengths,
    boxes: relations.boxes,
    specs: relations.specs,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

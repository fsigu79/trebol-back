import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq, sql } from 'drizzle-orm';
import type { ConflictError } from '../../../shared/domain/domain.error.js';
import type { Database } from '../../../shared/infrastructure/database/database.js';
import {
  foreignKeyViolation,
  uniqueViolation,
} from '../../../shared/infrastructure/database/pg-errors.js';
import {
  boxTypes,
  colors,
  productBoxes,
  productColors,
  productStemLengths,
  stemLengths,
} from '../../../shared/infrastructure/database/schema.js';
import { boxTypeInUse, duplicateBoxType, type BoxType, type BoxTypeInput } from '../domain/box-type.js';
import { colorInUse, duplicateColor, type Color, type ColorInput } from '../domain/color.js';
import type {
  BoxTypeRepository,
  ColorRepository,
  StemLengthRepository,
} from '../domain/product-option.repository.js';
import {
  duplicateStemLength,
  stemLengthInUse,
  type StemLength,
  type StemLengthInput,
} from '../domain/stem-length.js';

/** Traduce el nombre repetido (índice único) a ConflictError. */
async function withUniqueCheck<T>(duplicate: () => ConflictError, write: () => Promise<T>): Promise<T> {
  try {
    return await write();
  } catch (error) {
    if (uniqueViolation(error)) throw duplicate();
    throw error;
  }
}

/** Un producto la empezó a usar justo antes del borrado: la clave foránea lo rechaza. */
async function withInUseCheck<T>(inUse: () => ConflictError, write: () => Promise<T>): Promise<T> {
  try {
    return await write();
  } catch (error) {
    if (foreignKeyViolation(error)) throw inUse();
    throw error;
  }
}

@Injectable()
export class DrizzleColorRepository implements ColorRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  private query() {
    return this.db
      .select({
        id: colors.id,
        name: colors.name,
        hex: colors.hex,
        isActive: colors.isActive,
        createdAt: colors.createdAt,
        updatedAt: colors.updatedAt,
        productCount: sql<number>`(select count(distinct ${productColors.productId}) from ${productColors} where ${productColors.colorId} = ${colors.id})::int`,
      })
      .from(colors);
  }

  list(): Promise<Color[]> {
    return this.query();
  }

  async findById(id: string): Promise<Color | null> {
    const [row] = await this.query().where(eq(colors.id, id));
    return row ?? null;
  }

  async create(input: ColorInput): Promise<Color> {
    const [row] = await withUniqueCheck(duplicateColor, () =>
      this.db.insert(colors).values(input).returning(),
    );
    return { ...row, productCount: 0 };
  }

  async update(id: string, input: ColorInput): Promise<Color | null> {
    const [row] = await withUniqueCheck(duplicateColor, () =>
      this.db
        .update(colors)
        .set({ ...input, updatedAt: new Date() })
        .where(eq(colors.id, id))
        .returning({ id: colors.id }),
    );
    return row ? this.findById(id) : null;
  }

  async setActive(id: string, isActive: boolean): Promise<Color | null> {
    const [row] = await this.db
      .update(colors)
      .set({ isActive, updatedAt: new Date() })
      .where(eq(colors.id, id))
      .returning({ id: colors.id });
    return row ? this.findById(id) : null;
  }

  async delete(id: string): Promise<boolean> {
    const rows = await withInUseCheck(colorInUse, () =>
      this.db.delete(colors).where(eq(colors.id, id)).returning({ id: colors.id }),
    );
    return rows.length > 0;
  }
}

@Injectable()
export class DrizzleStemLengthRepository implements StemLengthRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  private query() {
    return this.db
      .select({
        id: stemLengths.id,
        label: stemLengths.label,
        detail: stemLengths.detail,
        isActive: stemLengths.isActive,
        createdAt: stemLengths.createdAt,
        updatedAt: stemLengths.updatedAt,
        productCount: sql<number>`(select count(distinct ${productStemLengths.productId}) from ${productStemLengths} where ${productStemLengths.stemLengthId} = ${stemLengths.id})::int`,
      })
      .from(stemLengths);
  }

  list(): Promise<StemLength[]> {
    return this.query();
  }

  async findById(id: string): Promise<StemLength | null> {
    const [row] = await this.query().where(eq(stemLengths.id, id));
    return row ?? null;
  }

  async create(input: StemLengthInput): Promise<StemLength> {
    const [row] = await withUniqueCheck(duplicateStemLength, () =>
      this.db.insert(stemLengths).values(input).returning(),
    );
    return { ...row, productCount: 0 };
  }

  async update(id: string, input: StemLengthInput): Promise<StemLength | null> {
    const [row] = await withUniqueCheck(duplicateStemLength, () =>
      this.db
        .update(stemLengths)
        .set({ ...input, updatedAt: new Date() })
        .where(eq(stemLengths.id, id))
        .returning({ id: stemLengths.id }),
    );
    return row ? this.findById(id) : null;
  }

  async setActive(id: string, isActive: boolean): Promise<StemLength | null> {
    const [row] = await this.db
      .update(stemLengths)
      .set({ isActive, updatedAt: new Date() })
      .where(eq(stemLengths.id, id))
      .returning({ id: stemLengths.id });
    return row ? this.findById(id) : null;
  }

  async delete(id: string): Promise<boolean> {
    const rows = await withInUseCheck(stemLengthInUse, () =>
      this.db.delete(stemLengths).where(eq(stemLengths.id, id)).returning({ id: stemLengths.id }),
    );
    return rows.length > 0;
  }
}

@Injectable()
export class DrizzleBoxTypeRepository implements BoxTypeRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  private query() {
    return this.db
      .select({
        id: boxTypes.id,
        name: boxTypes.name,
        detail: boxTypes.detail,
        isActive: boxTypes.isActive,
        createdAt: boxTypes.createdAt,
        updatedAt: boxTypes.updatedAt,
        // Un producto puede tener el mismo tipo de caja con distintos tallos por caja.
        productCount: sql<number>`(select count(distinct ${productBoxes.productId}) from ${productBoxes} where ${productBoxes.boxTypeId} = ${boxTypes.id})::int`,
      })
      .from(boxTypes);
  }

  list(): Promise<BoxType[]> {
    return this.query();
  }

  async findById(id: string): Promise<BoxType | null> {
    const [row] = await this.query().where(eq(boxTypes.id, id));
    return row ?? null;
  }

  async create(input: BoxTypeInput): Promise<BoxType> {
    const [row] = await withUniqueCheck(duplicateBoxType, () =>
      this.db.insert(boxTypes).values(input).returning(),
    );
    return { ...row, productCount: 0 };
  }

  async update(id: string, input: BoxTypeInput): Promise<BoxType | null> {
    const [row] = await withUniqueCheck(duplicateBoxType, () =>
      this.db
        .update(boxTypes)
        .set({ ...input, updatedAt: new Date() })
        .where(eq(boxTypes.id, id))
        .returning({ id: boxTypes.id }),
    );
    return row ? this.findById(id) : null;
  }

  async setActive(id: string, isActive: boolean): Promise<BoxType | null> {
    const [row] = await this.db
      .update(boxTypes)
      .set({ isActive, updatedAt: new Date() })
      .where(eq(boxTypes.id, id))
      .returning({ id: boxTypes.id });
    return row ? this.findById(id) : null;
  }

  async delete(id: string): Promise<boolean> {
    const rows = await withInUseCheck(boxTypeInUse, () =>
      this.db.delete(boxTypes).where(eq(boxTypes.id, id)).returning({ id: boxTypes.id }),
    );
    return rows.length > 0;
  }
}

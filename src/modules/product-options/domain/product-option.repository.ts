import type { BoxType, BoxTypeInput } from './box-type.js';
import type { Color, ColorInput } from './color.js';
import type { ProductOption } from './product-option.js';
import type { StemLength, StemLengthInput } from './stem-length.js';

/** Persistence port for an option catalog (colors, stem lengths or box types). */
export interface ProductOptionRepository<T extends ProductOption, I> {
  /** All of them, with how many products use each one (no guaranteed order). */
  list(): Promise<T[]>;
  findById(id: string): Promise<T | null>;
  /** Throws ConflictError if the name already exists (case-insensitive). */
  create(input: I): Promise<T>;
  /** Throws ConflictError if the name already exists. Null if it doesn't exist. */
  update(id: string, input: I): Promise<T | null>;
  /** Null if it doesn't exist. */
  setActive(id: string, isActive: boolean): Promise<T | null>;
  /** Throws ConflictError if any product uses it. False if it didn't exist. */
  delete(id: string): Promise<boolean>;
}

export type ColorRepository = ProductOptionRepository<Color, ColorInput>;
export type StemLengthRepository = ProductOptionRepository<StemLength, StemLengthInput>;
export type BoxTypeRepository = ProductOptionRepository<BoxType, BoxTypeInput>;

export const COLOR_REPOSITORY = Symbol('COLOR_REPOSITORY');
export const STEM_LENGTH_REPOSITORY = Symbol('STEM_LENGTH_REPOSITORY');
export const BOX_TYPE_REPOSITORY = Symbol('BOX_TYPE_REPOSITORY');

import type { BoxType, BoxTypeInput } from './box-type.js';
import type { Color, ColorInput } from './color.js';
import type { ProductOption } from './product-option.js';
import type { StemLength, StemLengthInput } from './stem-length.js';

/** Puerto de persistencia de un catálogo de opciones (colores, largos o tipos de caja). */
export interface ProductOptionRepository<T extends ProductOption, I> {
  /** Todas, con cuántos productos usan cada una (sin orden garantizado). */
  list(): Promise<T[]>;
  findById(id: string): Promise<T | null>;
  /** Lanza ConflictError si el nombre ya existe (sin distinguir mayúsculas). */
  create(input: I): Promise<T>;
  /** Lanza ConflictError si el nombre ya existe. Null si no existe. */
  update(id: string, input: I): Promise<T | null>;
  /** Null si no existe. */
  setActive(id: string, isActive: boolean): Promise<T | null>;
  /** Lanza ConflictError si algún producto la usa. False si no existía. */
  delete(id: string): Promise<boolean>;
}

export type ColorRepository = ProductOptionRepository<Color, ColorInput>;
export type StemLengthRepository = ProductOptionRepository<StemLength, StemLengthInput>;
export type BoxTypeRepository = ProductOptionRepository<BoxType, BoxTypeInput>;

export const COLOR_REPOSITORY = Symbol('COLOR_REPOSITORY');
export const STEM_LENGTH_REPOSITORY = Symbol('STEM_LENGTH_REPOSITORY');
export const BOX_TYPE_REPOSITORY = Symbol('BOX_TYPE_REPOSITORY');

import type { Category } from './category.js';

/** Puerto de persistencia de categorías. */
export interface CategoryRepository {
  /** Todas, por nombre, con cuántos productos usan cada una. */
  list(): Promise<Category[]>;
  findById(id: string): Promise<Category | null>;
  /** Lanza ConflictError si el nombre ya existe (sin distinguir mayúsculas). */
  create(name: string): Promise<Category>;
  /** Lanza ConflictError si el nombre ya existe. Null si la categoría no existe. */
  rename(id: string, name: string): Promise<Category | null>;
  /** Null si la categoría no existe. */
  setActive(id: string, isActive: boolean): Promise<Category | null>;
  /** Lanza ConflictError si algún producto la usa. False si no existía. */
  delete(id: string): Promise<boolean>;
}

export const CATEGORY_REPOSITORY = Symbol('CATEGORY_REPOSITORY');

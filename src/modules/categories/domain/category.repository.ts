import type { Category } from './category.js';

/** Persistence port for categories. */
export interface CategoryRepository {
  /** All of them, by name, with how many products use each one. */
  list(): Promise<Category[]>;
  findById(id: string): Promise<Category | null>;
  /** Throws ConflictError if the name already exists (case-insensitive). */
  create(name: string): Promise<Category>;
  /** Throws ConflictError if the name already exists. Null if the category doesn't exist. */
  rename(id: string, name: string): Promise<Category | null>;
  /** Null if the category doesn't exist. */
  setActive(id: string, isActive: boolean): Promise<Category | null>;
  /** Throws ConflictError if any product uses it. False if it didn't exist. */
  delete(id: string): Promise<boolean>;
}

export const CATEGORY_REPOSITORY = Symbol('CATEGORY_REPOSITORY');

import type { Category, CategorySection } from './category.js';

/** Persistence port for categories and their menu sections. */
export interface CategoryRepository {
  /** All of them, by section order then position (no section last, by name), with their product count. */
  list(): Promise<Category[]>;
  findById(id: string): Promise<Category | null>;
  /**
   * Created at the end of its section. Throws ConflictError if the name already exists
   * (case-insensitive) and NotFoundError if the section doesn't exist.
   */
  create(name: string, sectionId: string | null): Promise<Category>;
  /**
   * Renames and moves it; changing section puts it at the end of the new one.
   * Same errors as create. Null if the category doesn't exist.
   */
  update(id: string, changes: { name: string; sectionId: string | null }): Promise<Category | null>;
  /** Null if the category doesn't exist. */
  setActive(id: string, isActive: boolean): Promise<Category | null>;
  /** Throws ConflictError if any product uses it. False if it didn't exist. */
  delete(id: string): Promise<boolean>;
  /** Saves `ids` (all the categories of the section, or with none if null) as their order. */
  reorder(sectionId: string | null, ids: string[]): Promise<void>;

  /** All sections, in menu order, with how many categories each groups. */
  listSections(): Promise<CategorySection[]>;
  findSectionById(id: string): Promise<CategorySection | null>;
  /** Created last. Throws ConflictError if the name already exists (case-insensitive). */
  createSection(name: string): Promise<CategorySection>;
  /** Throws ConflictError if the name already exists. Null if the section doesn't exist. */
  renameSection(id: string, name: string): Promise<CategorySection | null>;
  /** Its categories stay, without a section. False if it didn't exist. */
  deleteSection(id: string): Promise<boolean>;
  /** Saves `ids` (all the sections) as the menu order. */
  reorderSections(ids: string[]): Promise<void>;
}

export const CATEGORY_REPOSITORY = Symbol('CATEGORY_REPOSITORY');

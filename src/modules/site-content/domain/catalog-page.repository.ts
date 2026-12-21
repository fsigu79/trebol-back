import type { CatalogPage } from './catalog-page.js';

/** Persistence port for the catalog banner. */
export interface CatalogPageRepository {
  /** null if it was never edited. */
  find(): Promise<CatalogPage | null>;
  /** Replaces the whole page (content and banner image). */
  save(page: Omit<CatalogPage, 'updatedAt'>): Promise<CatalogPage>;
}

export const CATALOG_PAGE_REPOSITORY = Symbol('CATALOG_PAGE_REPOSITORY');

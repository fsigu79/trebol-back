import type { CatalogPage } from '../domain/catalog-page.js';
import type { CatalogPageRepository } from '../domain/catalog-page.repository.js';

/** For tests (unit and e2e): same contract as the Drizzle repository. */
export class InMemoryCatalogPageRepository implements CatalogPageRepository {
  stored: CatalogPage | null = null;

  async find() {
    return this.stored ? structuredClone(this.stored) : null;
  }

  async save(page: Omit<CatalogPage, 'updatedAt'>) {
    this.stored = structuredClone({ ...page, updatedAt: new Date() });
    return structuredClone(this.stored);
  }
}

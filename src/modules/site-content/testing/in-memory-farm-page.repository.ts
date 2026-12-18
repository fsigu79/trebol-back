import type { FarmPage } from '../domain/farm-page.js';
import type { FarmPageRepository } from '../domain/farm-page.repository.js';

/** For tests (unit and e2e): same contract as the Drizzle repository. */
export class InMemoryFarmPageRepository implements FarmPageRepository {
  stored: FarmPage | null = null;

  async find() {
    return this.stored ? structuredClone(this.stored) : null;
  }

  async save(page: Omit<FarmPage, 'updatedAt'>) {
    this.stored = structuredClone({ ...page, updatedAt: new Date() });
    return structuredClone(this.stored);
  }
}

import type { HowToBuyPage } from '../domain/how-to-buy-page.js';
import type { HowToBuyPageRepository } from '../domain/how-to-buy-page.repository.js';

/** For tests (unit and e2e): same contract as the Drizzle repository. */
export class InMemoryHowToBuyPageRepository implements HowToBuyPageRepository {
  stored: HowToBuyPage | null = null;

  async find() {
    return this.stored ? structuredClone(this.stored) : null;
  }

  async save(page: Omit<HowToBuyPage, 'updatedAt'>) {
    this.stored = structuredClone({ ...page, updatedAt: new Date() });
    return structuredClone(this.stored);
  }
}

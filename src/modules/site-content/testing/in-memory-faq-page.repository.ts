import type { FaqPage } from '../domain/faq-page.js';
import type { FaqPageRepository } from '../domain/faq-page.repository.js';

/** For tests (unit and e2e): same contract as the Drizzle repository. */
export class InMemoryFaqPageRepository implements FaqPageRepository {
  stored: FaqPage | null = null;

  async find() {
    return this.stored ? structuredClone(this.stored) : null;
  }

  async save(page: Omit<FaqPage, 'updatedAt'>) {
    this.stored = structuredClone({ ...page, updatedAt: new Date() });
    return structuredClone(this.stored);
  }
}

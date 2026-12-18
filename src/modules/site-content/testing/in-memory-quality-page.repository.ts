import type { QualityPage } from '../domain/quality-page.js';
import type { QualityPageRepository } from '../domain/quality-page.repository.js';

/** For tests (unit and e2e): same contract as the Drizzle repository. */
export class InMemoryQualityPageRepository implements QualityPageRepository {
  stored: QualityPage | null = null;

  async find() {
    return this.stored ? structuredClone(this.stored) : null;
  }

  async save(page: Omit<QualityPage, 'updatedAt'>) {
    this.stored = structuredClone({ ...page, updatedAt: new Date() });
    return structuredClone(this.stored);
  }
}

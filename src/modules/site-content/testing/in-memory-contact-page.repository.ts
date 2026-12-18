import type { ContactPage } from '../domain/contact-page.js';
import type { ContactPageRepository } from '../domain/contact-page.repository.js';

/** For tests (unit and e2e): same contract as the Drizzle repository. */
export class InMemoryContactPageRepository implements ContactPageRepository {
  stored: ContactPage | null = null;

  async find() {
    return this.stored ? structuredClone(this.stored) : null;
  }

  async save(page: Omit<ContactPage, 'updatedAt'>) {
    this.stored = structuredClone({ ...page, updatedAt: new Date() });
    return structuredClone(this.stored);
  }
}

import type { FaqPage } from './faq-page.js';

/** Persistence port for the "FAQ" page. */
export interface FaqPageRepository {
  /** null if it was never edited. */
  find(): Promise<FaqPage | null>;
  /** Replaces the whole page (content and banner image). */
  save(page: Omit<FaqPage, 'updatedAt'>): Promise<FaqPage>;
}

export const FAQ_PAGE_REPOSITORY = Symbol('FAQ_PAGE_REPOSITORY');

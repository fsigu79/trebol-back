import type { HowToBuyPage } from './how-to-buy-page.js';

/** Persistence port for the "How to Buy" page. */
export interface HowToBuyPageRepository {
  /** null if it was never edited. */
  find(): Promise<HowToBuyPage | null>;
  /** Replaces the whole page (content and banner image). */
  save(page: Omit<HowToBuyPage, 'updatedAt'>): Promise<HowToBuyPage>;
}

export const HOW_TO_BUY_PAGE_REPOSITORY = Symbol('HOW_TO_BUY_PAGE_REPOSITORY');

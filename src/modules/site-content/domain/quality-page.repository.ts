import type { QualityPage } from './quality-page.js';

/** Persistence port for the "Our Quality Standards" page. */
export interface QualityPageRepository {
  /** null if it was never edited. */
  find(): Promise<QualityPage | null>;
  /** Replaces the whole page (content and images). */
  save(page: Omit<QualityPage, 'updatedAt'>): Promise<QualityPage>;
}

export const QUALITY_PAGE_REPOSITORY = Symbol('QUALITY_PAGE_REPOSITORY');

import type { FarmPage } from './farm-page.js';

/** Persistence port for the "Our Farm" page. */
export interface FarmPageRepository {
  /** null if it was never edited. */
  find(): Promise<FarmPage | null>;
  /** Replaces the whole page (content, images and thumbnails). */
  save(page: Omit<FarmPage, 'updatedAt'>): Promise<FarmPage>;
}

export const FARM_PAGE_REPOSITORY = Symbol('FARM_PAGE_REPOSITORY');

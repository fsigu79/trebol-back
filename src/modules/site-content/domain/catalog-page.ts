import { BusinessRuleError } from '../../../shared/domain/domain.error.js';

/**
 * Banner of the catalog (/shop-all and each category, e.g. /shop-all?category=tinted-roses).
 * Edited in the admin under "Catalog". The title is the one of "All Products"; with a category or
 * a search the site shows that name instead, with the same subtitle and image.
 */
export interface CatalogPageContent {
  banner: { title: string; subtitle: string };
}

export interface CatalogPage extends CatalogPageContent {
  /** Storage key of the banner image; null = the site uses its default. */
  bannerImage: string | null;
  /** null = never edited: it's the default content. */
  updatedAt: Date | null;
}

export const CATALOG_PAGE_KEY = 'catalog.page';

export const CATALOG_LIMITS = { bannerTitle: 80, bannerSubtitle: 300 } as const;

/** What the site shows today: returned until it is edited. */
export const DEFAULT_CATALOG_PAGE: CatalogPage = {
  banner: {
    title: 'All Products',
    subtitle:
      'Browse our roses, bouquets, flowers and greenery, and build your quote list.',
  },
  bannerImage: null,
  updatedAt: null,
};

/** Trims the texts; the title is required. */
export function normalizeCatalogPageContent(
  c: CatalogPageContent,
): CatalogPageContent {
  const title = c.banner.title.trim();
  if (!title) throw new BusinessRuleError('Banner title is required');
  return { banner: { title, subtitle: c.banner.subtitle.trim() } };
}

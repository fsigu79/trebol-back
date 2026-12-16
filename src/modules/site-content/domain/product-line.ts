import { BusinessRuleError } from '../../../shared/domain/domain.error.js';
import { assertSafeHref } from './safe-href.js';

/**
 * "Explore Our Product Lines" card on the home: image, name and the link
 * ("View products"). Edited in the admin under "Home › Product lines".
 */
export interface ProductLineContent {
  name: string;
  /** Where the card leads. */
  href: string;
  /** Link text, e.g. "View products". */
  linkLabel: string;
  /** Only active ones are shown on the site. */
  isActive: boolean;
}

export interface ProductLine extends ProductLineContent {
  id: string;
  /** Order in the grid: 0 = first. */
  position: number;
  imageKey: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/** Section title and description. */
export interface ProductLinesHeader {
  title: string;
  text: string;
}

/** The site grid has 4 slots: [tall] [2 stacked] [tall]. */
export const MAX_PRODUCT_LINES = 4;

export const PRODUCT_LINES_SECTION_KEY = 'home.product-lines';

export const DEFAULT_PRODUCT_LINES_HEADER: ProductLinesHeader = {
  title: 'Explore Our Product Lines',
  text: 'Roses, bouquets, flowers and greenery to complete every box. Review each line and add what you need to your quote list.',
};

export function normalizeProductLineContent(
  input: ProductLineContent,
): ProductLineContent {
  const name = input.name.trim();
  const href = input.href.trim();
  const linkLabel = input.linkLabel.trim();
  if (!name) throw new BusinessRuleError('Name is required');
  if (!linkLabel) throw new BusinessRuleError('Link text is required');
  assertSafeHref(href, 'Link');
  return { name, href, linkLabel, isActive: input.isActive };
}

export function normalizeProductLinesHeader(
  input: ProductLinesHeader,
): ProductLinesHeader {
  const title = input.title.trim();
  const text = input.text.trim();
  if (!title) throw new BusinessRuleError('Section title is required');
  if (!text) throw new BusinessRuleError('Section description is required');
  return { title, text };
}

export function assertCanAddProductLine(currentCount: number): void {
  if (currentCount >= MAX_PRODUCT_LINES) {
    throw new BusinessRuleError(
      `The grid allows up to ${MAX_PRODUCT_LINES} lines. Edit or delete an existing one.`,
    );
  }
}

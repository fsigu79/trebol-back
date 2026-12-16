import { BusinessRuleError } from '../../../shared/domain/domain.error.js';

/**
 * Allowed targets for a site link: anchor (#section), site path (/catalog),
 * http(s) URL, mailto: or tel:. Blocks `javascript:`, `data:` and protocol-relative URLs (//).
 */
const SAFE_HREF =
  /^(#[\w-]*|\/(?!\/)[^\s]*|https?:\/\/[^\s/$.?#][^\s]*|mailto:[^\s@]+@[^\s@]+|tel:\+?[\d\s()-]{6,})$/i;

export function assertSafeHref(href: string, field: string): void {
  if (!SAFE_HREF.test(href)) {
    throw new BusinessRuleError(
      `${field}: the link must start with #, /, http(s)://, mailto: or tel:`,
    );
  }
}

/** The new order must name each existing item exactly once. */
export function assertIsPermutation(
  existingIds: readonly string[],
  orderedIds: readonly string[],
): void {
  const existing = new Set(existingIds);
  const unique = new Set(orderedIds);
  const sameSet =
    unique.size === orderedIds.length &&
    unique.size === existing.size &&
    orderedIds.every((id) => existing.has(id));
  if (!sameSet) {
    throw new BusinessRuleError(
      'The order must include every item, each one only once. Reload the page and try again.',
    );
  }
}

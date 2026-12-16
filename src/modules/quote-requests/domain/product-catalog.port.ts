/** What the request copies from each product when submitted. */
export interface QuotableProduct {
  id: string;
  name: string;
  slug: string;
  /** Active category, or null. */
  categoryName: string | null;
}

/**
 * Current details of a requested product, for the request detail in the admin:
 * photo, active options (colors, lengths, boxes) and specifications. Not stored in the request.
 */
export interface QuotedProductReference {
  id: string;
  /** Active and with a photo: currently shown on the site. */
  isPublished: boolean;
  imageUrl: string | null;
  colors: { name: string; hex: string }[];
  stemLengths: { label: string; detail: string | null }[];
  boxes: { name: string; detail: string | null; stemsPerBox: number }[];
  specs: { label: string; value: string }[];
}

/**
 * Port to the product catalog: of the requested ids, the ones that are published
 * (active and with a photo, the same rule as the public catalog). The rest are skipped.
 * `findReferences`: current details of the ones that exist, published or not.
 */
export interface ProductCatalog {
  findPublished(ids: string[]): Promise<QuotableProduct[]>;
  findReferences(ids: string[]): Promise<QuotedProductReference[]>;
}

export const PRODUCT_CATALOG = Symbol('PRODUCT_CATALOG');

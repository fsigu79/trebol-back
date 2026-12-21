import { BusinessRuleError, ConflictError } from '../../../shared/domain/domain.error.js';

/**
 * Product in the general catalog: name, status, category and its photos (the first one is the main photo).
 * The site's "Best Sellers" section shows the ones that are active and also best sellers.
 */
export interface ProductContent {
  name: string;
  /** Only active products are published. An active product needs at least one photo. */
  isActive: boolean;
  /** Flagged for the site's "Best Sellers" section (only shown if it's also active). */
  isBestSeller: boolean;
  /** Assigned category, or null if it has none. */
  categoryId: string | null;
  /** Identifier in the public URL (`/products/<slug>`), unique. See `slugify` and `SLUG_PATTERN`. */
  slug: string;
  /** Short phrase below the name on the product page. */
  subtitle: string | null;
  /** Short description. Plain text; paragraphs are separated by a blank line. */
  description: string | null;
  /** Long description, shown below the details. Plain text; paragraphs separated by a blank line. */
  longDescription: string | null;
}

/** A row of the specifications (e.g. "Vase Life" → "up to 15 days with proper care"). */
export interface ProductSpec {
  label: string;
  value: string;
}

/**
 * A box the product is sold in: box type + stems per box. Flowers sold by the bunch also give
 * stems per bunch, which must divide the stems per box (25 × 14 bunches = 350 stems).
 */
export interface ProductBoxInput {
  boxTypeId: string;
  stemsPerBox: number;
  stemsPerBunch?: number | null;
}

/** Product configuration: colors, stem lengths, boxes and specifications, each list in order. */
export interface ProductOptions {
  colorIds: string[];
  stemLengthIds: string[];
  boxes: ProductBoxInput[];
  specs: ProductSpec[];
}

/** Texts of the product page. */
export type ProductDetails = Pick<ProductContent, 'slug' | 'subtitle' | 'description' | 'longDescription'>;

/**
 * What arrives on create or edit: a missing category means "no category".
 * Missing option lists, slug, subtitle and description mean
 * [] / generated / null on create and "leave as is" on edit.
 */
export type ProductInput = Pick<ProductContent, 'name' | 'isActive'> &
  Partial<ProductOptions> & {
    categoryId?: string | null;
    isBestSeller?: boolean;
    slug?: string;
    subtitle?: string | null;
    description?: string | null;
    longDescription?: string | null;
  };

export interface ProductCategory {
  id: string;
  name: string;
  /** If inactive, the site doesn't show its name. */
  isActive: boolean;
}

export interface ProductImage {
  id: string;
  /** File key in media storage. */
  key: string;
  /** 0 = main photo. */
  position: number;
}

export interface ProductColor {
  id: string;
  name: string;
  hex: string;
  /** Inactive: the product keeps it, but the admin no longer offers it. */
  isActive: boolean;
}

export interface ProductStemLength {
  id: string;
  label: string;
  detail: string | null;
  isActive: boolean;
}

export interface ProductBox {
  boxTypeId: string;
  name: string;
  detail: string | null;
  isActive: boolean;
  stemsPerBox: number;
  stemsPerBunch: number | null;
}

export interface Product extends ProductContent {
  id: string;
  /** Order on the site: 0 = first. */
  position: number;
  /** Sorted by `position`. */
  images: ProductImage[];
  /** The category of `categoryId`, with its name. */
  category: ProductCategory | null;
  /** In the order they were configured. */
  colors: ProductColor[];
  stemLengths: ProductStemLength[];
  boxes: ProductBox[];
  specs: ProductSpec[];
  createdAt: Date;
  updatedAt: Date;
}

export const MAX_PRODUCT_IMAGES = 8;
export const MAX_PRODUCT_NAME = 120;
export const MAX_PRODUCT_SLUG = 120;
export const MAX_PRODUCT_SUBTITLE = 160;
export const MAX_PRODUCT_DESCRIPTION = 2000;
export const MAX_PRODUCT_LONG_DESCRIPTION = 6000;
export const MAX_PRODUCT_SPECS = 20;
export const MAX_SPEC_LABEL = 60;
export const MAX_SPEC_VALUE = 120;

/** Lowercase letters, digits and single hyphens between words: `freedom-rose`. */
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** When the name leaves no letters or digits. */
const FALLBACK_SLUG = 'product';

/**
 * Slug from a text (same rule in admin, web and the migration that filled the existing ones):
 * lowercase, no accents, '&' → ' and ', anything not a letter or digit → '-', no hyphens at the ends.
 * May return '' if the text has no letters or digits.
 */
export function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, MAX_PRODUCT_SLUG)
    .replace(/-+$/, '');
}

/** As it arrives from the admin: trimmed and lowercased before validating the format. */
export const normalizeSlug = (slug: string) => slug.trim().toLowerCase();

export const isValidSlug = (slug: string) =>
  slug.length >= 1 && slug.length <= MAX_PRODUCT_SLUG && SLUG_PATTERN.test(slug);

export function assertValidSlug(slug: string): void {
  if (!isValidSlug(slug)) {
    throw new BusinessRuleError(
      `The slug only allows lowercase letters, numbers and hyphens between words (up to ${MAX_PRODUCT_SLUG} characters).`,
    );
  }
}

/** Base of the slug generated from the name. */
export const slugBaseFor = (name: string) => slugify(name) || FALLBACK_SLUG;

/** Candidate number `n` (1 = the base; then base-2, base-3…), trimming the base to stay within the max. */
export function slugCandidate(base: string, n: number): string {
  if (n <= 1) return base;
  const suffix = `-${n}`;
  return `${base.slice(0, MAX_PRODUCT_SLUG - suffix.length).replace(/-+$/, '')}${suffix}`;
}

export const slugTaken = () => new ConflictError('That slug is already used by another product.');

/** Trims; empty means null. */
function optionalText(value: string | null, max: number, label: string): string | null {
  const text = value?.replace(/\r\n?/g, '\n').trim() ?? '';
  if (!text) return null;
  if (text.length > max) throw new BusinessRuleError(`${label} allows up to ${max} characters`);
  return text;
}

/**
 * Only the fields that arrived (missing ones are left out: "don't change").
 * The slug is normalized and validated; the use case decides whether it's available.
 */
export function normalizeProductDetails(input: ProductInput): Partial<ProductDetails> {
  const details: Partial<ProductDetails> = {};
  if (input.slug !== undefined) {
    details.slug = normalizeSlug(input.slug);
    assertValidSlug(details.slug);
  }
  if (input.subtitle !== undefined) {
    details.subtitle = optionalText(input.subtitle, MAX_PRODUCT_SUBTITLE, 'The subtitle');
  }
  if (input.description !== undefined) {
    details.description = optionalText(input.description, MAX_PRODUCT_DESCRIPTION, 'The description');
  }
  if (input.longDescription !== undefined) {
    details.longDescription = optionalText(
      input.longDescription,
      MAX_PRODUCT_LONG_DESCRIPTION,
      'The long description',
    );
  }
  return details;
}

export function normalizeProductContent(
  input: ProductInput,
): Pick<ProductContent, 'name' | 'isActive' | 'isBestSeller' | 'categoryId'> {
  const name = input.name.trim();
  if (!name) throw new BusinessRuleError('Name is required');
  if (name.length > MAX_PRODUCT_NAME) {
    throw new BusinessRuleError(`Name allows up to ${MAX_PRODUCT_NAME} characters`);
  }
  return {
    name,
    isActive: input.isActive,
    isBestSeller: input.isBestSeller ?? false,
    categoryId: input.categoryId ?? null,
  };
}

export const MAX_STEMS_PER_BOX = 10000;

/**
 * Validates only the lists that arrived (missing ones stay undefined: "don't change").
 * No duplicates; in boxes, the same type may repeat with a different stem count.
 */
export function normalizeProductOptions(input: Partial<ProductOptions>): Partial<ProductOptions> {
  const options: Partial<ProductOptions> = {};
  if (input.colorIds) {
    assertNoDuplicates(input.colorIds, 'A color appears more than once in the list.');
    options.colorIds = [...input.colorIds];
  }
  if (input.stemLengthIds) {
    assertNoDuplicates(input.stemLengthIds, 'A stem length appears more than once in the list.');
    options.stemLengthIds = [...input.stemLengthIds];
  }
  if (input.boxes) {
    for (const box of input.boxes) {
      if (!Number.isInteger(box.stemsPerBox) || box.stemsPerBox < 1 || box.stemsPerBox > MAX_STEMS_PER_BOX) {
        throw new BusinessRuleError(
          `Stems per box must be a whole number between 1 and ${MAX_STEMS_PER_BOX}.`,
        );
      }
      const bunch = box.stemsPerBunch ?? null;
      if (bunch !== null && (!Number.isInteger(bunch) || bunch < 1 || box.stemsPerBox % bunch !== 0)) {
        throw new BusinessRuleError(
          'Stems per bunch must be a whole number that divides the stems per box exactly.',
        );
      }
    }
    assertNoDuplicates(
      input.boxes.map(boxKey),
      'A box appears more than once with the same stem count.',
    );
    options.boxes = input.boxes.map((b) => ({
      boxTypeId: b.boxTypeId,
      stemsPerBox: b.stemsPerBox,
      stemsPerBunch: b.stemsPerBunch ?? null,
    }));
  }
  if (input.specs) options.specs = normalizeSpecs(input.specs);
  return options;
}

/** Trimmed rows, in order; label and value are required. */
function normalizeSpecs(specs: readonly ProductSpec[]): ProductSpec[] {
  if (specs.length > MAX_PRODUCT_SPECS) {
    throw new BusinessRuleError(`Specifications allow up to ${MAX_PRODUCT_SPECS} rows.`);
  }
  return specs.map((spec) => {
    const label = spec.label.trim();
    const value = spec.value.trim();
    if (!label || label.length > MAX_SPEC_LABEL) {
      throw new BusinessRuleError(`Each specifications row needs a name of up to ${MAX_SPEC_LABEL} characters.`);
    }
    if (!value || value.length > MAX_SPEC_VALUE) {
      throw new BusinessRuleError(`Each specifications row needs a value of up to ${MAX_SPEC_VALUE} characters.`);
    }
    return { label, value };
  });
}

export const boxKey = (box: ProductBoxInput) => `${box.boxTypeId}:${box.stemsPerBox}`;

function assertNoDuplicates(values: readonly string[], message: string): void {
  if (new Set(values).size !== values.length) throw new BusinessRuleError(message);
}

export const unknownColor = () =>
  new BusinessRuleError('A selected color no longer exists. Reload the page and choose again.');
export const unknownStemLength = () =>
  new BusinessRuleError(
    'A selected stem length no longer exists. Reload the page and choose again.',
  );
export const unknownBoxType = () =>
  new BusinessRuleError(
    'A selected box type no longer exists. Reload the page and choose again.',
  );

export const unknownCategory = () =>
  new BusinessRuleError('The selected category no longer exists. Reload the page and choose another one.');

/** An active product is shown on the site, so it needs at least one photo. */
export function assertCanBeActive(isActive: boolean, imageCount: number): void {
  if (isActive && imageCount === 0) {
    throw new BusinessRuleError(
      'Upload at least one photo before activating the product: it can\'t be shown on the site without one.',
    );
  }
}

export function assertCanAddImage(imageCount: number): void {
  if (imageCount >= MAX_PRODUCT_IMAGES) {
    throw new BusinessRuleError(
      `A product allows up to ${MAX_PRODUCT_IMAGES} photos. Remove one before uploading another.`,
    );
  }
}

/** Removing the last photo of an active product would leave it without an image on the site. */
export function assertCanRemoveImage(product: Product): void {
  if (product.isActive && product.images.length <= 1) {
    throw new BusinessRuleError(
      'This is the only photo of an active product. Upload another one or deactivate the product before removing it.',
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

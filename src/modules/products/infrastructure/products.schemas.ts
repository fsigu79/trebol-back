import { z } from 'zod';
import {
  MAX_PRODUCT_DESCRIPTION,
  MAX_PRODUCT_LONG_DESCRIPTION,
  MAX_PRODUCT_IMAGES,
  MAX_PRODUCT_NAME,
  MAX_PRODUCT_SLUG,
  MAX_PRODUCT_SPECS,
  MAX_PRODUCT_SUBTITLE,
  MAX_SPEC_LABEL,
  MAX_SPEC_VALUE,
  MAX_STEMS_PER_BOX,
  SLUG_PATTERN,
} from '../domain/product.js';

/** Max items per option list (guards against oversized bodies). */
const MAX_OPTIONS = 200;

const uniqueIds = (message: string) =>
  z
    .array(z.uuid(message))
    .max(MAX_OPTIONS)
    .refine((ids) => new Set(ids).size === ids.length, 'The list has duplicate ids');

const boxSchema = z.strictObject({
  boxTypeId: z.uuid('Invalid box type id'),
  stemsPerBox: z.number().int().min(1).max(MAX_STEMS_PER_BOX),
  stemsPerBunch: z.number().int().min(1).max(MAX_STEMS_PER_BOX).nullable().optional(),
});

/** Trimmed and lowercased before validating the format. */
const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, 'Slug is required')
  .max(MAX_PRODUCT_SLUG, `Slug allows up to ${MAX_PRODUCT_SLUG} characters`)
  .regex(SLUG_PATTERN, 'The slug only allows lowercase letters, numbers and hyphens between words (e.g. freedom-rose)');

const specSchema = z.strictObject({
  label: z
    .string()
    .trim()
    .min(1, 'Each specifications row needs a name')
    .max(MAX_SPEC_LABEL, `Row name allows up to ${MAX_SPEC_LABEL} characters`),
  value: z
    .string()
    .trim()
    .min(1, 'Each specifications row needs a value')
    .max(MAX_SPEC_VALUE, `Row value allows up to ${MAX_SPEC_VALUE} characters`),
});

/** POST and PUT of a product. */
export const productSchema = z.strictObject({
  name: z.string().trim().min(1, 'Name is required').max(MAX_PRODUCT_NAME),
  isActive: z.boolean().default(false),
  /** Shown in the site's "Best Sellers" (if it's also active). */
  isBestSeller: z.boolean().default(false),
  /** null or missing: no category. */
  categoryId: z.uuid('Invalid category id').nullable().default(null),
  /**
   * Product options, in order. Missing: [] on create; on edit, the current ones are kept.
   * Present: they replace the whole list.
   */
  colorIds: uniqueIds('Invalid color id').optional(),
  stemLengthIds: uniqueIds('Invalid stem length id').optional(),
  /** The same box type may repeat with a different stem count, not with the same one. */
  boxes: z
    .array(boxSchema)
    .max(MAX_OPTIONS)
    .refine(
      (boxes) => new Set(boxes.map((b) => `${b.boxTypeId}:${b.stemsPerBox}`)).size === boxes.length,
      'A box appears more than once with the same stem count',
    )
    .optional(),
  /** Public URL. Missing: generated from the name on create (base, base-2…); kept on edit. */
  slug: slugSchema.optional(),
  /** null or '' clear it. Missing: null on create; kept on edit. */
  subtitle: z
    .string()
    .trim()
    .max(MAX_PRODUCT_SUBTITLE, `Subtitle allows up to ${MAX_PRODUCT_SUBTITLE} characters`)
    .nullable()
    .optional(),
  /** Plain text; paragraphs separated by a blank line. Same as `subtitle` if missing. */
  description: z
    .string()
    .trim()
    .max(MAX_PRODUCT_DESCRIPTION, `Description allows up to ${MAX_PRODUCT_DESCRIPTION} characters`)
    .nullable()
    .optional(),
  /** Long description, plain text. Same as `subtitle` if missing. */
  longDescription: z
    .string()
    .trim()
    .max(
      MAX_PRODUCT_LONG_DESCRIPTION,
      `Long description allows up to ${MAX_PRODUCT_LONG_DESCRIPTION} characters`,
    )
    .nullable()
    .optional(),
  /** Specifications in order. Missing: [] on create; kept on edit. */
  specs: z
    .array(specSchema)
    .max(MAX_PRODUCT_SPECS, `Specifications allow up to ${MAX_PRODUCT_SPECS} rows`)
    .optional(),
});
export type ProductBody = z.infer<typeof productSchema>;

/** PUT /products/order: the ids of every product in the desired order. */
export const reorderProductsSchema = z.strictObject({
  ids: z.array(z.uuid()).min(1).max(1000),
});
export type ReorderProductsBody = z.infer<typeof reorderProductsSchema>;

/** PUT /products/:id/images/order: the ids of all its photos; the first one becomes the main photo. */
export const reorderProductImagesSchema = z.strictObject({
  ids: z.array(z.uuid()).min(1).max(MAX_PRODUCT_IMAGES),
});
export type ReorderProductImagesBody = z.infer<typeof reorderProductImagesSchema>;

export const productIdSchema = z.uuid('Invalid product id');

/**
 * GET /products/slug-availability: an invalid format is not a 400, it answers `valid: false`
 * (the admin validates it while typing). Only the length is limited.
 */
export const slugAvailabilityQuerySchema = z.object({
  slug: z.string('Missing slug to check').max(500),
  excludeId: z.uuid('Invalid product id').optional(),
});
export type SlugAvailabilityQuery = z.infer<typeof slugAvailabilityQuerySchema>;

/** GET /products/catalog/:slug: any reasonable text; if it doesn't exist or isn't valid, 404. */
export const catalogSlugSchema = z.string().max(500);
export const imageIdSchema = z.uuid('Invalid photo id');

/** Max size of each photo. */
export const MAX_PRODUCT_IMAGE_BYTES = 20 * 1024 * 1024;

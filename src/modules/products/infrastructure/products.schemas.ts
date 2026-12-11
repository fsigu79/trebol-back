import { z } from 'zod';
import {
  MAX_PRODUCT_DESCRIPTION,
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

/** Máximo de elementos por lista de opciones (protege de cuerpos desmedidos). */
const MAX_OPTIONS = 200;

const uniqueIds = (message: string) =>
  z
    .array(z.uuid(message))
    .max(MAX_OPTIONS)
    .refine((ids) => new Set(ids).size === ids.length, 'La lista tiene ids repetidos');

const boxSchema = z.strictObject({
  boxTypeId: z.uuid('Id de tipo de caja inválido'),
  stemsPerBox: z.number().int().min(1).max(MAX_STEMS_PER_BOX),
});

/** Se recorta y pasa a minúsculas antes de validar el formato. */
const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, 'El slug es obligatorio')
  .max(MAX_PRODUCT_SLUG, `El slug admite hasta ${MAX_PRODUCT_SLUG} caracteres`)
  .regex(SLUG_PATTERN, 'El slug solo admite minúsculas, números y guiones entre palabras (p. ej. freedom-rose)');

const specSchema = z.strictObject({
  label: z
    .string()
    .trim()
    .min(1, 'Cada fila de la ficha necesita un nombre')
    .max(MAX_SPEC_LABEL, `El nombre de la fila admite hasta ${MAX_SPEC_LABEL} caracteres`),
  value: z
    .string()
    .trim()
    .min(1, 'Cada fila de la ficha necesita un valor')
    .max(MAX_SPEC_VALUE, `El valor de la fila admite hasta ${MAX_SPEC_VALUE} caracteres`),
});

/** POST y PUT de un producto. */
export const productSchema = z.strictObject({
  name: z.string().trim().min(1, 'El nombre es obligatorio').max(MAX_PRODUCT_NAME),
  isActive: z.boolean().default(false),
  /** Sale en "Best Sellers" del sitio (si además está activo). */
  isBestSeller: z.boolean().default(false),
  /** null o ausente: sin categoría. */
  categoryId: z.uuid('Id de categoría inválido').nullable().default(null),
  /**
   * Opciones del producto, en orden. Ausentes: [] al crear; al editar, se conservan las actuales.
   * Presentes: reemplazan la lista completa.
   */
  colorIds: uniqueIds('Id de color inválido').optional(),
  stemLengthIds: uniqueIds('Id de largo de tallo inválido').optional(),
  /** El mismo tipo de caja puede repetirse con distinta cantidad de tallos, no con la misma. */
  boxes: z
    .array(boxSchema)
    .max(MAX_OPTIONS)
    .refine(
      (boxes) => new Set(boxes.map((b) => `${b.boxTypeId}:${b.stemsPerBox}`)).size === boxes.length,
      'Una caja está repetida con la misma cantidad de tallos',
    )
    .optional(),
  /** URL pública. Ausente: al crear se genera del nombre (base, base-2…); al editar se conserva. */
  slug: slugSchema.optional(),
  /** null o '' lo vacían. Ausente: null al crear; al editar se conserva. */
  subtitle: z
    .string()
    .trim()
    .max(MAX_PRODUCT_SUBTITLE, `El subtítulo admite hasta ${MAX_PRODUCT_SUBTITLE} caracteres`)
    .nullable()
    .optional(),
  /** Texto plano; párrafos separados por una línea en blanco. Igual que `subtitle` si falta. */
  description: z
    .string()
    .trim()
    .max(MAX_PRODUCT_DESCRIPTION, `La descripción admite hasta ${MAX_PRODUCT_DESCRIPTION} caracteres`)
    .nullable()
    .optional(),
  /** Ficha técnica en orden. Ausente: [] al crear; al editar se conserva. */
  specs: z
    .array(specSchema)
    .max(MAX_PRODUCT_SPECS, `La ficha técnica admite hasta ${MAX_PRODUCT_SPECS} filas`)
    .optional(),
});
export type ProductBody = z.infer<typeof productSchema>;

/** PUT /products/order: los ids de todos los productos en el orden deseado. */
export const reorderProductsSchema = z.strictObject({
  ids: z.array(z.uuid()).min(1).max(1000),
});
export type ReorderProductsBody = z.infer<typeof reorderProductsSchema>;

/** PUT /products/:id/images/order: los ids de todas sus fotos; la primera queda como principal. */
export const reorderProductImagesSchema = z.strictObject({
  ids: z.array(z.uuid()).min(1).max(MAX_PRODUCT_IMAGES),
});
export type ReorderProductImagesBody = z.infer<typeof reorderProductImagesSchema>;

export const productIdSchema = z.uuid('Id de producto inválido');

/**
 * GET /products/slug-availability: un formato inválido no es 400, se responde `valid: false`
 * (el admin lo valida mientras se escribe). Solo se limita el largo.
 */
export const slugAvailabilityQuerySchema = z.object({
  slug: z.string('Falta el slug a verificar').max(500),
  excludeId: z.uuid('Id de producto inválido').optional(),
});
export type SlugAvailabilityQuery = z.infer<typeof slugAvailabilityQuerySchema>;

/** GET /products/catalog/:slug: cualquier texto razonable; si no existe o no es válido, 404. */
export const catalogSlugSchema = z.string().max(500);
export const imageIdSchema = z.uuid('Id de foto inválido');

/** Tamaño máximo de cada foto. */
export const MAX_PRODUCT_IMAGE_BYTES = 5 * 1024 * 1024;

import { z } from 'zod';
import { MAX_PRODUCT_IMAGES, MAX_PRODUCT_NAME, MAX_STEMS_PER_BOX } from '../domain/product.js';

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
export const imageIdSchema = z.uuid('Id de foto inválido');

/** Tamaño máximo de cada foto. */
export const MAX_PRODUCT_IMAGE_BYTES = 5 * 1024 * 1024;

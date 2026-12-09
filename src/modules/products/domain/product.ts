import { BusinessRuleError } from '../../../shared/domain/domain.error.js';

/**
 * Producto del catálogo general: nombre, estado, categoría y sus fotos (la primera es la principal).
 * La sección "Best Sellers" del sitio muestra los que son activos y además best seller.
 */
export interface ProductContent {
  name: string;
  /** Solo los activos se publican. Un producto activo necesita al menos una foto. */
  isActive: boolean;
  /** Marcado para la sección "Best Sellers" del sitio (solo sale si además está activo). */
  isBestSeller: boolean;
  /** Categoría asignada, o null si no tiene. */
  categoryId: string | null;
}

/** Una caja en que se vende el producto: tipo de caja + tallos por caja. */
export interface ProductBoxInput {
  boxTypeId: string;
  stemsPerBox: number;
}

/** Configuración del producto: colores, largos de tallo y cajas, cada lista en orden. */
export interface ProductOptions {
  colorIds: string[];
  stemLengthIds: string[];
  boxes: ProductBoxInput[];
}

/**
 * Lo que llega al crear o editar: sin categoría equivale a "sin categoría".
 * Las listas de opciones ausentes valen [] al crear y "dejar como está" al editar.
 */
export type ProductInput = Omit<ProductContent, 'categoryId' | 'isBestSeller'> &
  Partial<ProductOptions> & {
    categoryId?: string | null;
    isBestSeller?: boolean;
  };

export interface ProductCategory {
  id: string;
  name: string;
  /** Si está desactivada, el sitio no muestra su nombre. */
  isActive: boolean;
}

export interface ProductImage {
  id: string;
  /** Clave del archivo en el almacenamiento de medios. */
  key: string;
  /** 0 = foto principal. */
  position: number;
}

export interface ProductColor {
  id: string;
  name: string;
  hex: string;
  /** Desactivado: el producto lo conserva, pero el admin ya no lo ofrece. */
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
}

export interface Product extends ProductContent {
  id: string;
  /** Orden en el sitio: 0 = primero. */
  position: number;
  /** Ordenadas por `position`. */
  images: ProductImage[];
  /** La categoría de `categoryId`, con su nombre. */
  category: ProductCategory | null;
  /** En el orden en que se configuraron. */
  colors: ProductColor[];
  stemLengths: ProductStemLength[];
  boxes: ProductBox[];
  createdAt: Date;
  updatedAt: Date;
}

export const MAX_PRODUCT_IMAGES = 8;
export const MAX_PRODUCT_NAME = 120;

export function normalizeProductContent(input: ProductInput): ProductContent {
  const name = input.name.trim();
  if (!name) throw new BusinessRuleError('El nombre es obligatorio');
  if (name.length > MAX_PRODUCT_NAME) {
    throw new BusinessRuleError(`El nombre admite hasta ${MAX_PRODUCT_NAME} caracteres`);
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
 * Valida solo las listas que llegaron (las ausentes quedan undefined: "no cambiar").
 * Sin repetidos; en cajas, sí puede repetirse el tipo con distinta cantidad de tallos.
 */
export function normalizeProductOptions(input: Partial<ProductOptions>): Partial<ProductOptions> {
  const options: Partial<ProductOptions> = {};
  if (input.colorIds) {
    assertNoDuplicates(input.colorIds, 'Un color está repetido en la lista.');
    options.colorIds = [...input.colorIds];
  }
  if (input.stemLengthIds) {
    assertNoDuplicates(input.stemLengthIds, 'Un largo de tallo está repetido en la lista.');
    options.stemLengthIds = [...input.stemLengthIds];
  }
  if (input.boxes) {
    for (const box of input.boxes) {
      if (!Number.isInteger(box.stemsPerBox) || box.stemsPerBox < 1 || box.stemsPerBox > MAX_STEMS_PER_BOX) {
        throw new BusinessRuleError(
          `Los tallos por caja deben ser un número entero entre 1 y ${MAX_STEMS_PER_BOX}.`,
        );
      }
    }
    assertNoDuplicates(
      input.boxes.map(boxKey),
      'Una caja está repetida con la misma cantidad de tallos.',
    );
    options.boxes = input.boxes.map((b) => ({ boxTypeId: b.boxTypeId, stemsPerBox: b.stemsPerBox }));
  }
  return options;
}

export const boxKey = (box: ProductBoxInput) => `${box.boxTypeId}:${box.stemsPerBox}`;

function assertNoDuplicates(values: readonly string[], message: string): void {
  if (new Set(values).size !== values.length) throw new BusinessRuleError(message);
}

export const unknownColor = () =>
  new BusinessRuleError('Algún color elegido ya no existe. Recarga la página y vuelve a elegir.');
export const unknownStemLength = () =>
  new BusinessRuleError(
    'Algún largo de tallo elegido ya no existe. Recarga la página y vuelve a elegir.',
  );
export const unknownBoxType = () =>
  new BusinessRuleError(
    'Algún tipo de caja elegido ya no existe. Recarga la página y vuelve a elegir.',
  );

export const unknownCategory = () =>
  new BusinessRuleError('La categoría elegida ya no existe. Recarga la página y elige otra.');

/** Un producto activo se muestra en el sitio, así que necesita al menos una foto. */
export function assertCanBeActive(isActive: boolean, imageCount: number): void {
  if (isActive && imageCount === 0) {
    throw new BusinessRuleError(
      'Sube al menos una foto antes de activar el producto: sin foto no se puede mostrar en el sitio.',
    );
  }
}

export function assertCanAddImage(imageCount: number): void {
  if (imageCount >= MAX_PRODUCT_IMAGES) {
    throw new BusinessRuleError(
      `Un producto admite hasta ${MAX_PRODUCT_IMAGES} fotos. Quita una antes de subir otra.`,
    );
  }
}

/** Quitar la última foto de un producto activo lo dejaría sin imagen en el sitio. */
export function assertCanRemoveImage(product: Product): void {
  if (product.isActive && product.images.length <= 1) {
    throw new BusinessRuleError(
      'Es la única foto de un producto activo. Sube otra o desactiva el producto antes de quitarla.',
    );
  }
}

/** El nuevo orden debe nombrar cada elemento existente exactamente una vez. */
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
      'El orden debe incluir todos los elementos, cada uno una sola vez. Recarga la página e inténtalo de nuevo.',
    );
  }
}

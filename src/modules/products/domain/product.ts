import { BusinessRuleError, ConflictError } from '../../../shared/domain/domain.error.js';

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
  /** Identificador de la URL pública (`/products/<slug>`), único. Ver `slugify` y `SLUG_PATTERN`. */
  slug: string;
  /** Frase corta bajo el nombre en la página del producto. */
  subtitle: string | null;
  /** Texto plano; los párrafos se separan con una línea en blanco. */
  description: string | null;
}

/** Una fila de la ficha técnica (p. ej. "Vase Life" → "up to 15 days with proper care"). */
export interface ProductSpec {
  label: string;
  value: string;
}

/** Una caja en que se vende el producto: tipo de caja + tallos por caja. */
export interface ProductBoxInput {
  boxTypeId: string;
  stemsPerBox: number;
}

/** Configuración del producto: colores, largos de tallo, cajas y ficha técnica, cada lista en orden. */
export interface ProductOptions {
  colorIds: string[];
  stemLengthIds: string[];
  boxes: ProductBoxInput[];
  specs: ProductSpec[];
}

/** Textos de la página del producto. */
export type ProductDetails = Pick<ProductContent, 'slug' | 'subtitle' | 'description'>;

/**
 * Lo que llega al crear o editar: sin categoría equivale a "sin categoría".
 * Las listas de opciones, el slug, el subtítulo y la descripción ausentes valen
 * [] / generado / null al crear y "dejar como está" al editar.
 */
export type ProductInput = Pick<ProductContent, 'name' | 'isActive'> &
  Partial<ProductOptions> & {
    categoryId?: string | null;
    isBestSeller?: boolean;
    slug?: string;
    subtitle?: string | null;
    description?: string | null;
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
  specs: ProductSpec[];
  createdAt: Date;
  updatedAt: Date;
}

export const MAX_PRODUCT_IMAGES = 8;
export const MAX_PRODUCT_NAME = 120;
export const MAX_PRODUCT_SLUG = 120;
export const MAX_PRODUCT_SUBTITLE = 160;
export const MAX_PRODUCT_DESCRIPTION = 2000;
export const MAX_PRODUCT_SPECS = 20;
export const MAX_SPEC_LABEL = 60;
export const MAX_SPEC_VALUE = 120;

/** Minúsculas, números y guiones simples entre palabras: `freedom-rose`. */
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** Si el nombre no deja ninguna letra ni número. */
const FALLBACK_SLUG = 'producto';

/**
 * Slug a partir de un texto (la misma regla en admin, web y la migración que llenó los existentes):
 * minúsculas, sin tildes, '&' → ' and ', lo que no sea letra o número → '-', sin guiones en los extremos.
 * Puede devolver '' si el texto no tiene letras ni números.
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

/** Como llega del admin: se recorta y pasa a minúsculas antes de validar el formato. */
export const normalizeSlug = (slug: string) => slug.trim().toLowerCase();

export const isValidSlug = (slug: string) =>
  slug.length >= 1 && slug.length <= MAX_PRODUCT_SLUG && SLUG_PATTERN.test(slug);

export function assertValidSlug(slug: string): void {
  if (!isValidSlug(slug)) {
    throw new BusinessRuleError(
      `El slug solo admite minúsculas, números y guiones entre palabras (hasta ${MAX_PRODUCT_SLUG} caracteres).`,
    );
  }
}

/** Base del slug generado desde el nombre. */
export const slugBaseFor = (name: string) => slugify(name) || FALLBACK_SLUG;

/** Candidato número `n` (1 = la base; luego base-2, base-3…), recortando la base para no pasar el máximo. */
export function slugCandidate(base: string, n: number): string {
  if (n <= 1) return base;
  const suffix = `-${n}`;
  return `${base.slice(0, MAX_PRODUCT_SLUG - suffix.length).replace(/-+$/, '')}${suffix}`;
}

export const slugTaken = () => new ConflictError('Ese slug ya lo usa otro producto.');

/** Recorta; vacío equivale a null. */
function optionalText(value: string | null, max: number, label: string): string | null {
  const text = value?.replace(/\r\n?/g, '\n').trim() ?? '';
  if (!text) return null;
  if (text.length > max) throw new BusinessRuleError(`${label} admite hasta ${max} caracteres`);
  return text;
}

/**
 * Solo los campos que llegaron (los ausentes quedan fuera: "no cambiar").
 * El slug se normaliza y se valida; su disponibilidad la decide el caso de uso.
 */
export function normalizeProductDetails(input: ProductInput): Partial<ProductDetails> {
  const details: Partial<ProductDetails> = {};
  if (input.slug !== undefined) {
    details.slug = normalizeSlug(input.slug);
    assertValidSlug(details.slug);
  }
  if (input.subtitle !== undefined) {
    details.subtitle = optionalText(input.subtitle, MAX_PRODUCT_SUBTITLE, 'El subtítulo');
  }
  if (input.description !== undefined) {
    details.description = optionalText(input.description, MAX_PRODUCT_DESCRIPTION, 'La descripción');
  }
  return details;
}

export function normalizeProductContent(
  input: ProductInput,
): Pick<ProductContent, 'name' | 'isActive' | 'isBestSeller' | 'categoryId'> {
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
  if (input.specs) options.specs = normalizeSpecs(input.specs);
  return options;
}

/** Filas recortadas, en orden; etiqueta y valor obligatorios. */
function normalizeSpecs(specs: readonly ProductSpec[]): ProductSpec[] {
  if (specs.length > MAX_PRODUCT_SPECS) {
    throw new BusinessRuleError(`La ficha técnica admite hasta ${MAX_PRODUCT_SPECS} filas.`);
  }
  return specs.map((spec) => {
    const label = spec.label.trim();
    const value = spec.value.trim();
    if (!label || label.length > MAX_SPEC_LABEL) {
      throw new BusinessRuleError(`Cada fila de la ficha necesita un nombre de hasta ${MAX_SPEC_LABEL} caracteres.`);
    }
    if (!value || value.length > MAX_SPEC_VALUE) {
      throw new BusinessRuleError(`Cada fila de la ficha necesita un valor de hasta ${MAX_SPEC_VALUE} caracteres.`);
    }
    return { label, value };
  });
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

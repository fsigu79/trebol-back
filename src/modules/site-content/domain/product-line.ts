import { BusinessRuleError } from '../../../shared/domain/domain.error.js';
import { assertSafeHref } from './safe-href.js';

/**
 * Tarjeta de "Explore Our Product Lines" en el home: imagen, nombre y el enlace
 * ("View products"). Se editan desde el admin en "Home › Product lines".
 */
export interface ProductLineContent {
  name: string;
  /** A dónde lleva la tarjeta. */
  href: string;
  /** Texto del enlace, p. ej. "View products". */
  linkLabel: string;
  /** Solo las activas se muestran en el sitio. */
  isActive: boolean;
}

export interface ProductLine extends ProductLineContent {
  id: string;
  /** Orden en la grilla: 0 = primera. */
  position: number;
  imageKey: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/** Título y descripción de la sección. */
export interface ProductLinesHeader {
  title: string;
  text: string;
}

/** La grilla del sitio tiene 4 espacios: [alta] [2 apiladas] [alta]. */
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
  if (!name) throw new BusinessRuleError('El nombre es obligatorio');
  if (!linkLabel) throw new BusinessRuleError('El texto del enlace es obligatorio');
  assertSafeHref(href, 'Enlace');
  return { name, href, linkLabel, isActive: input.isActive };
}

export function normalizeProductLinesHeader(
  input: ProductLinesHeader,
): ProductLinesHeader {
  const title = input.title.trim();
  const text = input.text.trim();
  if (!title) throw new BusinessRuleError('El título de la sección es obligatorio');
  if (!text) throw new BusinessRuleError('La descripción de la sección es obligatoria');
  return { title, text };
}

export function assertCanAddProductLine(currentCount: number): void {
  if (currentCount >= MAX_PRODUCT_LINES) {
    throw new BusinessRuleError(
      `La grilla admite hasta ${MAX_PRODUCT_LINES} líneas. Edita o borra una existente.`,
    );
  }
}

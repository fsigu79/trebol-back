import { BusinessRuleError, NotFoundError } from '../../../shared/domain/domain.error.js';
import type { QuotedProductReference } from './product-catalog.port.js';

/** Estado de seguimiento que maneja el admin. Toda solicitud nace 'new'. */
export const QUOTE_REQUEST_STATUSES = ['new', 'in_progress', 'closed'] as const;
export type QuoteRequestStatus = (typeof QUOTE_REQUEST_STATUSES)[number];

/**
 * Tipo de solicitud: 'quote' viene de "Get Your Quote" (con productos);
 * 'contact' viene de "Contact Us" (mensaje sin productos).
 */
export const QUOTE_REQUEST_TYPES = ['quote', 'contact'] as const;
export type QuoteRequestType = (typeof QUOTE_REQUEST_TYPES)[number];

export const MAX_QUOTE_NAME = 80;
export const MAX_QUOTE_COMPANY = 120;
export const MAX_QUOTE_EMAIL = 254;
export const MAX_QUOTE_MESSAGE = 2000;
export const MAX_QUOTE_PRODUCTS = 100;
/** E.164: `+` y de 7 a 15 dígitos, sin cero inicial (`+13055550123`). */
export const PHONE_PATTERN = /^\+[1-9]\d{6,14}$/;

/** Datos de contacto que llegan del formulario "Get Your Quote" (ya validados y limpios). */
export interface QuoteRequestContact {
  firstName: string;
  lastName: string;
  company: string | null;
  /** En minúsculas. */
  email: string;
  country: string;
  phone: string;
  importsFromEcuador: boolean;
  message: string | null;
}

/**
 * Un producto de la solicitud, copiado al enviarla: si después se renombra o se borra,
 * la solicitud se sigue leyendo igual (`productId` queda null si se borró).
 */
export interface QuoteRequestItem {
  productId: string | null;
  productName: string;
  productSlug: string;
  /** Categoría activa al enviarla, o null. */
  categoryName: string | null;
}

/** Lo que se guarda al enviarla: el tipo y los datos de contacto. */
export interface NewQuoteRequest extends QuoteRequestContact {
  type: QuoteRequestType;
}

/** Prefijo de la referencia legible de una solicitud (TR-00001). */
export const QUOTE_REFERENCE_PREFIX = 'TR-';

/**
 * Referencia legible a partir del número correlativo: `TR-` y el número con ceros a la
 * izquierda hasta 5 dígitos (1 → TR-00001; 123456 → TR-123456). Una sola serie para
 * cotizaciones y mensajes de contacto.
 */
export function formatQuoteReference(number: number): string {
  return QUOTE_REFERENCE_PREFIX + String(number).padStart(5, '0');
}

export interface QuoteRequestSummary extends NewQuoteRequest {
  id: string;
  /** Correlativo asignado por la base de datos al guardarla (1, 2, 3…). */
  number: number;
  /** `formatQuoteReference(number)`, p. ej. TR-00004. */
  reference: string;
  status: QuoteRequestStatus;
  createdAt: Date;
  updatedAt: Date;
  /** Cuántos productos pidió. */
  itemCount: number;
}

export interface QuoteRequest extends QuoteRequestSummary {
  /** En el orden en que los eligió. */
  items: QuoteRequestItem[];
}

/** Un producto de la solicitud con su ficha actual del catálogo (null si se borró). */
export interface QuoteRequestItemDetail extends QuoteRequestItem {
  product: QuotedProductReference | null;
}

/** Lo que ve el admin al abrir una solicitud: los productos con su ficha actual. */
export interface QuoteRequestDetail extends QuoteRequestSummary {
  items: QuoteRequestItemDetail[];
}

/** Cuántas solicitudes hay en cada estado (para las pestañas del admin). */
export type QuoteRequestCounts = Record<QuoteRequestStatus, number>;

/** Cuántas solicitudes hay de cada tipo (para el filtro por tipo del admin). */
export type QuoteRequestTypeCounts = Record<QuoteRequestType, number>;

/** Sin repetidos, conservando el orden de la primera aparición. */
export function uniqueInOrder(ids: readonly string[]): string[] {
  return [...new Set(ids)];
}

/** Público (el sitio está en inglés): algún producto ya no existe o no está publicado. */
export const productsUnavailable = (unavailableProductIds: string[]) =>
  new BusinessRuleError('Some products are no longer available.', { unavailableProductIds });

export const noProducts = () => new BusinessRuleError('Select at least one product.');

export const contactWithProducts = () =>
  new BusinessRuleError('A contact message cannot include products.');

export const quoteRequestNotFound = () =>
  new NotFoundError('La solicitud de cotización no existe o ya fue borrada');

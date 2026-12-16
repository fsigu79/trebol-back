import { BusinessRuleError, NotFoundError } from '../../../shared/domain/domain.error.js';
import type { QuotedProductReference } from './product-catalog.port.js';

/** Follow-up status managed by the admin. Every request starts as 'new'. */
export const QUOTE_REQUEST_STATUSES = ['new', 'in_progress', 'closed'] as const;
export type QuoteRequestStatus = (typeof QUOTE_REQUEST_STATUSES)[number];

/**
 * Request type: 'quote' comes from "Get Your Quote" (with products);
 * 'contact' comes from "Contact Us" (message without products).
 */
export const QUOTE_REQUEST_TYPES = ['quote', 'contact'] as const;
export type QuoteRequestType = (typeof QUOTE_REQUEST_TYPES)[number];

export const MAX_QUOTE_NAME = 80;
export const MAX_QUOTE_COMPANY = 120;
export const MAX_QUOTE_EMAIL = 254;
export const MAX_QUOTE_MESSAGE = 2000;
export const MAX_QUOTE_PRODUCTS = 100;
/** E.164: `+` and 7 to 15 digits, no leading zero (`+13055550123`). */
export const PHONE_PATTERN = /^\+[1-9]\d{6,14}$/;

/** Contact details from the "Get Your Quote" form (already validated and cleaned). */
export interface QuoteRequestContact {
  firstName: string;
  lastName: string;
  company: string | null;
  /** Lowercase. */
  email: string;
  country: string;
  phone: string;
  importsFromEcuador: boolean;
  message: string | null;
}

/**
 * A product of the request, copied on submit: if it is later renamed or deleted,
 * the request still reads the same (`productId` becomes null if it was deleted).
 */
export interface QuoteRequestItem {
  productId: string | null;
  productName: string;
  productSlug: string;
  /** Active category at submit time, or null. */
  categoryName: string | null;
}

/** What is stored on submit: the type and the contact details. */
export interface NewQuoteRequest extends QuoteRequestContact {
  type: QuoteRequestType;
}

/** Prefix of a request's readable reference (TR-00001). */
export const QUOTE_REFERENCE_PREFIX = 'TR-';

/**
 * Readable reference from the sequential number: `TR-` and the number left-padded with
 * zeros to 5 digits (1 → TR-00001; 123456 → TR-123456). A single series for
 * quotes and contact messages.
 */
export function formatQuoteReference(number: number): string {
  return QUOTE_REFERENCE_PREFIX + String(number).padStart(5, '0');
}

export interface QuoteRequestSummary extends NewQuoteRequest {
  id: string;
  /** Sequential number assigned by the database on save (1, 2, 3…). */
  number: number;
  /** `formatQuoteReference(number)`, e.g. TR-00004. */
  reference: string;
  status: QuoteRequestStatus;
  createdAt: Date;
  updatedAt: Date;
  /** How many products were requested. */
  itemCount: number;
}

export interface QuoteRequest extends QuoteRequestSummary {
  /** In the order they were chosen. */
  items: QuoteRequestItem[];
}

/** A product of the request with its current catalog details (null if deleted). */
export interface QuoteRequestItemDetail extends QuoteRequestItem {
  product: QuotedProductReference | null;
}

/** What the admin sees when opening a request: the products with their current details. */
export interface QuoteRequestDetail extends QuoteRequestSummary {
  items: QuoteRequestItemDetail[];
}

/** How many requests there are in each status (for the admin tabs). */
export type QuoteRequestCounts = Record<QuoteRequestStatus, number>;

/** How many requests there are of each type (for the admin type filter). */
export type QuoteRequestTypeCounts = Record<QuoteRequestType, number>;

/** No duplicates, keeping the order of first appearance. */
export function uniqueInOrder(ids: readonly string[]): string[] {
  return [...new Set(ids)];
}

/** Public: some product no longer exists or is not published. */
export const productsUnavailable = (unavailableProductIds: string[]) =>
  new BusinessRuleError('Some products are no longer available.', { unavailableProductIds });

export const noProducts = () => new BusinessRuleError('Select at least one product.');

export const contactWithProducts = () =>
  new BusinessRuleError('A contact message cannot include products.');

export const quoteRequestNotFound = () =>
  new NotFoundError('The quote request does not exist or was already deleted');

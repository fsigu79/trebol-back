import { z } from 'zod';
import { isCountryCode } from '../domain/countries.js';
import {
  MAX_QUOTE_COMPANY,
  MAX_QUOTE_EMAIL,
  MAX_QUOTE_MESSAGE,
  MAX_QUOTE_NAME,
  MAX_QUOTE_PRODUCTS,
  PHONE_PATTERN,
  QUOTE_REQUEST_STATUSES,
  QUOTE_REQUEST_TYPES,
  uniqueInOrder,
} from '../domain/quote-request.js';
import {
  ANGLE_BRACKETS,
  CODE_FORBIDDEN,
  MESSAGE_FORBIDDEN,
  PERSON_NAME_PATTERN,
  STRICT_FORBIDDEN,
  URL_PATTERN,
  cleanText,
  emailShapeIsValid,
  hasForbiddenChars,
  type ForbiddenChars,
} from '../domain/quote-request-text.js';

/** A rule: if `fails` returns true, the field is rejected with `message`. */
type Rule = [fails: (value: string) => boolean, message: string];

/** First problem of the (already cleaned) text, or null if it passes. */
function textIssue(value: string, label: string, forbidden: readonly ForbiddenChars[], rules: Rule[]) {
  if (hasForbiddenChars(value, forbidden)) return `${label} contains invalid characters.`;
  return rules.find(([fails]) => fails(value))?.[1] ?? null;
}

/**
 * Public form text: NFC → trim → forbidden characters → rules in order.
 * Only the first problem is reported, so each field has a single message.
 */
const publicText = (label: string, forbidden: readonly ForbiddenChars[], rules: Rule[]) =>
  z
    .string(`${label} is required.`)
    .transform(cleanText)
    .superRefine((value, ctx) => {
      const message = textIssue(value, label, forbidden, rules);
      if (message) ctx.addIssue({ code: 'custom', message });
    });

/** Like `publicText`, but optional: empty (or missing, or null) means null. */
const optionalPublicText = (label: string, forbidden: readonly ForbiddenChars[], rules: Rule[]) =>
  z
    .string(`${label} must be text.`)
    .nullish()
    .transform((value) => (value == null ? null : cleanText(value) || null))
    .superRefine((value, ctx) => {
      const message = value === null ? null : textIssue(value, label, forbidden, rules);
      if (message) ctx.addIssue({ code: 'custom', message });
    });

const required = (label: string): Rule => [(v) => v.length === 0, `${label} is required.`];
const maxLength = (label: string, max: number): Rule => [
  (v) => v.length > max,
  `${label} must be at most ${max} characters.`,
];

const personName = (label: string) =>
  publicText(label, STRICT_FORBIDDEN, [
    required(label),
    maxLength(label, MAX_QUOTE_NAME),
    [(v) => !PERSON_NAME_PATTERN.test(v), 'Use only letters, spaces, apostrophes, periods or hyphens.'],
  ]);

const INVALID_EMAIL = 'Enter a valid email address.';
const emailFormat = z.email(INVALID_EMAIL);

/**
 * POST /quote-requests (public).
 * `type` 'quote' (default) requires 1 to 100 products; 'contact' allows no products
 * (`productIds` missing or empty). Text rules in domain/quote-request-text.ts.
 */
export const quoteRequestSchema = z
  .strictObject({
    type: z.enum(QUOTE_REQUEST_TYPES, 'Type must be quote or contact.').default('quote'),
    firstName: personName('First name'),
    lastName: personName('Last name'),
    company: optionalPublicText('Company', STRICT_FORBIDDEN, [
      maxLength('Company', MAX_QUOTE_COMPANY),
      [(v) => ANGLE_BRACKETS.test(v), 'Company cannot contain < or >.'],
      [(v) => URL_PATTERN.test(v), 'Company cannot contain links.'],
    ]),
    email: publicText('Email', STRICT_FORBIDDEN, [
      required('Email'),
      maxLength('Email', MAX_QUOTE_EMAIL),
      [(v) => !emailShapeIsValid(v) || !emailFormat.safeParse(v).success, INVALID_EMAIL],
    ]).transform((v) => v.toLowerCase()),
    country: publicText('Country', CODE_FORBIDDEN, [
      [(v) => !isCountryCode(v), 'Select a valid country.'],
    ]),
    phone: publicText('Phone', CODE_FORBIDDEN, [
      [(v) => !PHONE_PATTERN.test(v), 'Phone must be in international format, e.g. +13055550123.'],
    ]),
    importsFromEcuador: z.boolean(),
    message: optionalPublicText('Message', MESSAGE_FORBIDDEN, [
      maxLength('Message', MAX_QUOTE_MESSAGE),
    ]),
    productIds: z
      .array(z.uuid('Invalid product id.'))
      .max(MAX_QUOTE_PRODUCTS, `Select up to ${MAX_QUOTE_PRODUCTS} products.`)
      .optional()
      .transform((ids) => uniqueInOrder(ids ?? [])),
    /** Honeypot: hidden in the form; a person doesn't fill it in. */
    website: z.string().optional(),
  })
  .superRefine((body, ctx) => {
    if (body.type === 'quote' && !body.productIds.length) {
      ctx.addIssue({ code: 'custom', path: ['productIds'], message: 'Select at least one product.' });
    }
    if (body.type === 'contact' && body.productIds.length) {
      ctx.addIssue({
        code: 'custom',
        path: ['productIds'],
        message: 'A contact message cannot include products.',
      });
    }
  });
export type QuoteRequestBody = z.infer<typeof quoteRequestSchema>;

/** GET /quote-requests. */
export const listQuoteRequestsQuerySchema = z.object({
  status: z.enum(QUOTE_REQUEST_STATUSES).optional(),
  type: z.enum(QUOTE_REQUEST_TYPES).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
export type ListQuoteRequestsQuery = z.infer<typeof listQuoteRequestsQuerySchema>;

/** PATCH /quote-requests/:id. */
export const quoteRequestStatusSchema = z.strictObject({
  status: z.enum(QUOTE_REQUEST_STATUSES, 'Invalid status: new, in_progress or closed'),
});
export type QuoteRequestStatusBody = z.infer<typeof quoteRequestStatusSchema>;

export const quoteRequestIdSchema = z.uuid('Invalid request id');

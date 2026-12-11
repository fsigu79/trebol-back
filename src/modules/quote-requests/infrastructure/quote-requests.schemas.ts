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

/** Una regla: si `fails` da true, el campo se rechaza con `message`. */
type Rule = [fails: (value: string) => boolean, message: string];

/** Primer problema del texto (ya limpio), o null si cumple. */
function textIssue(value: string, label: string, forbidden: readonly ForbiddenChars[], rules: Rule[]) {
  if (hasForbiddenChars(value, forbidden)) return `${label} contains invalid characters.`;
  return rules.find(([fails]) => fails(value))?.[1] ?? null;
}

/**
 * Texto del formulario público: NFC → recorte → caracteres prohibidos → reglas en orden.
 * Solo se informa el primer problema, para que cada campo tenga un único mensaje.
 */
const publicText = (label: string, forbidden: readonly ForbiddenChars[], rules: Rule[]) =>
  z
    .string(`${label} is required.`)
    .transform(cleanText)
    .superRefine((value, ctx) => {
      const message = textIssue(value, label, forbidden, rules);
      if (message) ctx.addIssue({ code: 'custom', message });
    });

/** Como `publicText`, pero opcional: vacío (o ausente, o null) equivale a null. */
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
 * POST /quote-requests (público: los mensajes van en inglés, como el sitio).
 * `type` 'quote' (por defecto) exige de 1 a 100 productos; 'contact' no admite productos
 * (`productIds` ausente o vacío). Reglas de texto en domain/quote-request-text.ts.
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
    /** Honeypot: oculto en el formulario; una persona no lo llena. */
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
  status: z.enum(QUOTE_REQUEST_STATUSES, 'Estado inválido: new, in_progress o closed'),
});
export type QuoteRequestStatusBody = z.infer<typeof quoteRequestStatusSchema>;

export const quoteRequestIdSchema = z.uuid('Id de solicitud inválido');

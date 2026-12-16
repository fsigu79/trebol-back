/**
 * Rules for the text coming from the public form (quote and contact). Pure, no Zod:
 * the HTTP schema applies them and trebol-web mirrors them as-is.
 *
 * Order for each field: normalize to NFC → trim → check forbidden characters → length → format.
 * Only the first problem of each field is reported.
 */

/** C0 and C1 (U+0000–U+001F, U+007F–U+009F): forbidden in every field except the message. */
// oxlint-disable-next-line no-control-regex -- detecting them is exactly the point
export const CONTROL_CHARS = /[\u0000-\u001F\u007F-\u009F]/;
/** The message allows line feed (\n), carriage return (\r) and tab (\t); the rest of C0/C1, no. */
// oxlint-disable-next-line no-control-regex -- detecting them is exactly the point
export const MESSAGE_CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/;
/** Direction marks (override/isolate) U+202A–U+202E and U+2066–U+2069: forbidden in every field. */
export const BIDI_CHARS = /[\u202A-\u202E\u2066-\u2069]/;
/** Zero width U+200B–U+200D and U+FEFF: forbidden in names, company and email. */
export const ZERO_WIDTH_CHARS = /[\u200B-\u200D\uFEFF]/;
/** First and last name: starts with a letter; then letters (with accents), spaces, apostrophes, periods or hyphens. */
export const PERSON_NAME_PATTERN = /^[\p{L}\p{M}][\p{L}\p{M}\s'’.-]*$/u;
/** Links (forbidden in company). */
export const URL_PATTERN = /(https?:\/\/|www\.)/i;
export const ANGLE_BRACKETS = /[<>]/;
/** Local part of the email (before the @): up to 64 characters (RFC 5321). */
export const MAX_EMAIL_LOCAL_PART = 64;

/** Normalizes to NFC and trims surrounding whitespace. */
export function cleanText(value: string): string {
  return value.normalize('NFC').trim();
}

export type ForbiddenChars = 'control' | 'message-control' | 'bidi' | 'zero-width';

const FORBIDDEN: Record<ForbiddenChars, RegExp> = {
  control: CONTROL_CHARS,
  'message-control': MESSAGE_CONTROL_CHARS,
  bidi: BIDI_CHARS,
  'zero-width': ZERO_WIDTH_CHARS,
};

/** True if the text has any of the given character groups. */
export function hasForbiddenChars(value: string, groups: readonly ForbiddenChars[]): boolean {
  return groups.some((group) => FORBIDDEN[group].test(value));
}

/** First name, last name, company and email: no controls, no direction marks, no zero width. */
export const STRICT_FORBIDDEN: readonly ForbiddenChars[] = ['control', 'bidi', 'zero-width'];
/** Country and phone: no controls or direction marks (the format already rules out the rest). */
export const CODE_FORBIDDEN: readonly ForbiddenChars[] = ['control', 'bidi'];
/** Message: only \n, \r and \t among controls; no direction marks. */
export const MESSAGE_FORBIDDEN: readonly ForbiddenChars[] = ['message-control', 'bidi'];

/**
 * Extra email rules, besides the format: no spaces, exactly one @
 * and a local part of up to 64 characters.
 */
export function emailShapeIsValid(email: string): boolean {
  if (/\s/u.test(email)) return false;
  const parts = email.split('@');
  return parts.length === 2 && parts[0].length >= 1 && parts[0].length <= MAX_EMAIL_LOCAL_PART;
}

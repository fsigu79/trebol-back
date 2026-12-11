/**
 * Reglas del texto que llega del formulario público (cotización y contacto). Puras, sin Zod:
 * el esquema HTTP las aplica y trebol-web las replica tal cual.
 *
 * Orden en cada campo: normalizar a NFC → recortar → revisar caracteres prohibidos → largo → formato.
 * Se informa solo el primer problema de cada campo.
 */

/** C0 y C1 (U+0000–U+001F, U+007F–U+009F): prohibidos en todos los campos menos el mensaje. */
// oxlint-disable-next-line no-control-regex -- detectarlos es justamente el objetivo
export const CONTROL_CHARS = /[\u0000-\u001F\u007F-\u009F]/;
/** En el mensaje se permiten salto de línea (\n), retorno (\r) y tabulación (\t); el resto de C0/C1, no. */
// oxlint-disable-next-line no-control-regex -- detectarlos es justamente el objetivo
export const MESSAGE_CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/;
/** Marcas de dirección (override/isolate) U+202A–U+202E y U+2066–U+2069: prohibidas en todos los campos. */
export const BIDI_CHARS = /[\u202A-\u202E\u2066-\u2069]/;
/** Ancho cero U+200B–U+200D y U+FEFF: prohibidos en nombres, empresa y email. */
export const ZERO_WIDTH_CHARS = /[\u200B-\u200D\uFEFF]/;
/** Nombre y apellido: empieza con letra; luego letras (con tildes), espacios, apóstrofos, puntos o guiones. */
export const PERSON_NAME_PATTERN = /^[\p{L}\p{M}][\p{L}\p{M}\s'’.-]*$/u;
/** Enlaces (prohibidos en empresa). */
export const URL_PATTERN = /(https?:\/\/|www\.)/i;
export const ANGLE_BRACKETS = /[<>]/;
/** Parte local del email (antes de la @): hasta 64 caracteres (RFC 5321). */
export const MAX_EMAIL_LOCAL_PART = 64;

/** Normaliza a NFC y recorta los espacios de los extremos. */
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

/** True si el texto tiene alguno de los grupos de caracteres indicados. */
export function hasForbiddenChars(value: string, groups: readonly ForbiddenChars[]): boolean {
  return groups.some((group) => FORBIDDEN[group].test(value));
}

/** Nombre, apellido, empresa y email: sin controles, sin marcas de dirección, sin ancho cero. */
export const STRICT_FORBIDDEN: readonly ForbiddenChars[] = ['control', 'bidi', 'zero-width'];
/** País y teléfono: sin controles ni marcas de dirección (el formato ya descarta lo demás). */
export const CODE_FORBIDDEN: readonly ForbiddenChars[] = ['control', 'bidi'];
/** Mensaje: solo \n, \r y \t entre los controles; sin marcas de dirección. */
export const MESSAGE_FORBIDDEN: readonly ForbiddenChars[] = ['message-control', 'bidi'];

/**
 * Reglas extra del email, además del formato: sin espacios, exactamente una @
 * y parte local de hasta 64 caracteres.
 */
export function emailShapeIsValid(email: string): boolean {
  if (/\s/u.test(email)) return false;
  const parts = email.split('@');
  return parts.length === 2 && parts[0].length >= 1 && parts[0].length <= MAX_EMAIL_LOCAL_PART;
}

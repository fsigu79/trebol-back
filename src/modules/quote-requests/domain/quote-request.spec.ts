import { describe, expect, it } from 'vitest';
import { COUNTRY_CODES, isCountryCode } from './countries.js';
import { formatQuoteReference } from './quote-request.js';
import {
  CODE_FORBIDDEN,
  MESSAGE_FORBIDDEN,
  PERSON_NAME_PATTERN,
  STRICT_FORBIDDEN,
  URL_PATTERN,
  cleanText,
  emailShapeIsValid,
  hasForbiddenChars,
} from './quote-request-text.js';

describe('formatQuoteReference', () => {
  it('TR- y el número con ceros hasta 5 dígitos; desde 100000, todos los dígitos', () => {
    expect(formatQuoteReference(1)).toBe('TR-00001');
    expect(formatQuoteReference(4)).toBe('TR-00004');
    expect(formatQuoteReference(99999)).toBe('TR-99999');
    expect(formatQuoteReference(100000)).toBe('TR-100000');
    expect(formatQuoteReference(1234567)).toBe('TR-1234567');
  });
});

describe('países', () => {
  it('acepta los del selector del sitio (incluido XK) y rechaza códigos inventados', () => {
    expect(COUNTRY_CODES).toHaveLength(243);
    expect(new Set(COUNTRY_CODES).size).toBe(243);
    for (const code of ['US', 'EC', 'XK', 'ZW']) expect(isCountryCode(code)).toBe(true);
    for (const code of ['ZZ', 'XX', 'us', 'USA', '', 'AQ']) expect(isCountryCode(code)).toBe(false);
  });
});

describe('reglas de texto', () => {
  it('cleanText normaliza a NFC y recorta', () => {
    expect(cleanText('  José ')).toBe('José');
  });

  it('nombres: letras con tildes, espacios, apóstrofos, puntos y guiones; nada más', () => {
    for (const ok of ["José María O'Neil-Peña", 'Zoë', 'J. R.', 'D’Angelo', '李小龙']) {
      expect(PERSON_NAME_PATTERN.test(ok), ok).toBe(true);
    }
    for (const bad of ['<script>', 'Jane2', '-Jane', "'Jane", 'Jane!', 'a@b', 'http://x']) {
      expect(PERSON_NAME_PATTERN.test(bad), bad).toBe(false);
    }
  });

  it('caracteres prohibidos por grupo de campos', () => {
    expect(hasForbiddenChars('Ja\u0000ne', STRICT_FORBIDDEN)).toBe(true);
    expect(hasForbiddenChars('Ja\u009Fne', STRICT_FORBIDDEN)).toBe(true);
    expect(hasForbiddenChars('Ja\u202Ene', STRICT_FORBIDDEN)).toBe(true);
    expect(hasForbiddenChars('Ja\u2069ne', STRICT_FORBIDDEN)).toBe(true);
    expect(hasForbiddenChars('Ja\u200Bne', STRICT_FORBIDDEN)).toBe(true);
    expect(hasForbiddenChars('Ja\uFEFFne', STRICT_FORBIDDEN)).toBe(true);
    expect(hasForbiddenChars('José', STRICT_FORBIDDEN)).toBe(false);
    // País y teléfono: controles y bidi.
    expect(hasForbiddenChars('U\u0001S', CODE_FORBIDDEN)).toBe(true);
    // Mensaje: \n, \r y \t sí; NUL, otros C0/C1 y bidi no; ancho cero sí (emojis compuestos).
    expect(hasForbiddenChars('a\r\n\tb', MESSAGE_FORBIDDEN)).toBe(false);
    expect(hasForbiddenChars('a\u0000b', MESSAGE_FORBIDDEN)).toBe(true);
    expect(hasForbiddenChars('a\u000Bb', MESSAGE_FORBIDDEN)).toBe(true);
    expect(hasForbiddenChars('a\u0085b', MESSAGE_FORBIDDEN)).toBe(true);
    expect(hasForbiddenChars('a\u202Db', MESSAGE_FORBIDDEN)).toBe(true);
    expect(hasForbiddenChars('👨\u200D👩', MESSAGE_FORBIDDEN)).toBe(false);
  });

  it('enlaces en empresa', () => {
    expect(URL_PATTERN.test('see HTTPS://x.com')).toBe(true);
    expect(URL_PATTERN.test('WWW.x.com')).toBe(true);
    expect(URL_PATTERN.test('Bloom & Co')).toBe(false);
  });

  it('email: sin espacios, una sola @ y parte local de hasta 64', () => {
    expect(emailShapeIsValid('jane@bloom.co')).toBe(true);
    expect(emailShapeIsValid(`${'a'.repeat(64)}@bloom.co`)).toBe(true);
    expect(emailShapeIsValid(`${'a'.repeat(65)}@bloom.co`)).toBe(false);
    expect(emailShapeIsValid('ja ne@bloom.co')).toBe(false);
    expect(emailShapeIsValid('a@b@bloom.co')).toBe(false);
    expect(emailShapeIsValid('@bloom.co')).toBe(false);
  });
});

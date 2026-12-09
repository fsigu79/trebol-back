import { describe, expect, it } from 'vitest';
import { BusinessRuleError } from '../../../shared/domain/domain.error.js';
import {
  MAX_HERO_SLIDES,
  assertCanAddSlide,
  assertIsPermutation,
  assertSafeHref,
  normalizeHeroSlideContent,
} from './hero-slide.js';

const content = {
  title: '  Rosas  ',
  text: ' Desde Cuenca ',
  primaryCta: { label: ' Ver ', href: ' #product-lines ' },
  secondaryCta: { label: 'Escríbenos', href: 'mailto:ventas@trebolroses.com' },
  isActive: true,
};

describe('normalizeHeroSlideContent', () => {
  it('recorta espacios y conserva isActive', () => {
    expect(normalizeHeroSlideContent({ ...content, isActive: false })).toEqual({
      title: 'Rosas',
      text: 'Desde Cuenca',
      primaryCta: { label: 'Ver', href: '#product-lines' },
      secondaryCta: { label: 'Escríbenos', href: 'mailto:ventas@trebolroses.com' },
      isActive: false,
    });
  });

  it.each([
    [{ ...content, title: '  ' }, 'El título es obligatorio'],
    [{ ...content, text: '' }, 'La descripción es obligatoria'],
    [{ ...content, primaryCta: { label: ' ', href: '#x' } }, 'Botón principal: el texto es obligatorio'],
    [{ ...content, secondaryCta: { label: 'X', href: 'javascript:alert(1)' } }, 'Botón secundario'],
  ])('rechaza contenido inválido (%#)', (input, message) => {
    expect(() => normalizeHeroSlideContent(input)).toThrow(BusinessRuleError);
    expect(() => normalizeHeroSlideContent(input)).toThrow(message);
  });
});

describe('assertSafeHref', () => {
  it.each(['#closing', '/catalogo', 'https://trebolroses.com', 'mailto:a@b.co', 'tel:+593 99 869 8662'])(
    'acepta %s',
    (href) => expect(() => assertSafeHref(href, 'Botón')).not.toThrow(),
  );

  it.each(['javascript:alert(1)', 'data:text/html,x', '//evil.com', 'ftp://x.com', 'catalogo'])(
    'rechaza %s',
    (href) => expect(() => assertSafeHref(href, 'Botón')).toThrow(BusinessRuleError),
  );
});

describe('assertCanAddSlide', () => {
  it(`permite hasta ${MAX_HERO_SLIDES} slides`, () => {
    expect(() => assertCanAddSlide(MAX_HERO_SLIDES - 1)).not.toThrow();
    expect(() => assertCanAddSlide(MAX_HERO_SLIDES)).toThrow(BusinessRuleError);
  });
});

describe('assertIsPermutation', () => {
  const ids = ['a', 'b', 'c'];

  it('acepta los mismos ids en otro orden', () => {
    expect(() => assertIsPermutation(ids, ['c', 'a', 'b'])).not.toThrow();
  });

  it.each([
    [['a', 'b']],
    [['a', 'b', 'c', 'd']],
    [['a', 'a', 'b']],
    [['a', 'b', 'x']],
  ])('rechaza %j', (ordered) => {
    expect(() => assertIsPermutation(ids, ordered)).toThrow(BusinessRuleError);
  });
});

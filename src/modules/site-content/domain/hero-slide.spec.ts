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
  title: '  Roses  ',
  text: ' From Cuenca ',
  primaryCta: { label: ' View ', href: ' #product-lines ' },
  secondaryCta: { label: 'Write to us', href: 'mailto:ventas@trebolroses.com' },
  isActive: true,
};

describe('normalizeHeroSlideContent', () => {
  it('trims whitespace and keeps isActive', () => {
    expect(normalizeHeroSlideContent({ ...content, isActive: false })).toEqual({
      title: 'Roses',
      text: 'From Cuenca',
      primaryCta: { label: 'View', href: '#product-lines' },
      secondaryCta: { label: 'Write to us', href: 'mailto:ventas@trebolroses.com' },
      isActive: false,
    });
  });

  it.each([
    [{ ...content, title: '  ' }, 'Title is required'],
    [{ ...content, text: '' }, 'Description is required'],
    [{ ...content, primaryCta: { label: ' ', href: '#x' } }, 'Primary button: text is required'],
    [{ ...content, secondaryCta: { label: 'X', href: 'javascript:alert(1)' } }, 'Secondary button'],
  ])('rejects invalid content (%#)', (input, message) => {
    expect(() => normalizeHeroSlideContent(input)).toThrow(BusinessRuleError);
    expect(() => normalizeHeroSlideContent(input)).toThrow(message);
  });
});

describe('assertSafeHref', () => {
  it.each(['#closing', '/catalogo', 'https://trebolroses.com', 'mailto:a@b.co', 'tel:+593 99 869 8662'])(
    'accepts %s',
    (href) => expect(() => assertSafeHref(href, 'Button')).not.toThrow(),
  );

  it.each(['javascript:alert(1)', 'data:text/html,x', '//evil.com', 'ftp://x.com', 'catalogo'])(
    'rejects %s',
    (href) => expect(() => assertSafeHref(href, 'Button')).toThrow(BusinessRuleError),
  );
});

describe('assertCanAddSlide', () => {
  it(`allows up to ${MAX_HERO_SLIDES} slides`, () => {
    expect(() => assertCanAddSlide(MAX_HERO_SLIDES - 1)).not.toThrow();
    expect(() => assertCanAddSlide(MAX_HERO_SLIDES)).toThrow(BusinessRuleError);
  });
});

describe('assertIsPermutation', () => {
  const ids = ['a', 'b', 'c'];

  it('accepts the same ids in another order', () => {
    expect(() => assertIsPermutation(ids, ['c', 'a', 'b'])).not.toThrow();
  });

  it.each([
    [['a', 'b']],
    [['a', 'b', 'c', 'd']],
    [['a', 'a', 'b']],
    [['a', 'b', 'x']],
  ])('rejects %j', (ordered) => {
    expect(() => assertIsPermutation(ids, ordered)).toThrow(BusinessRuleError);
  });
});

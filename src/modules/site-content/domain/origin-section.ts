import { BusinessRuleError } from '../../../shared/domain/domain.error.js';
import { assertSafeHref } from './safe-href.js';

/**
 * Home "Our Origin" section: eyebrow, title, text, a button and an image.
 * There is only one; edited in the admin under "Home › Our Origin".
 */
export interface OriginContent {
  /** Small text above the title, e.g. "Our Origin". */
  eyebrow: string;
  title: string;
  text: string;
  cta: { label: string; href: string };
}

export interface OriginSection extends OriginContent {
  /** null = no custom image (the site uses its default). */
  imageKey: string | null;
  /** null = never edited: it's the default content. */
  updatedAt: Date | null;
}

export const ORIGIN_SECTION_KEY = 'home.origin';

export const ORIGIN_LIMITS = { eyebrow: 40, title: 120, text: 600, ctaLabel: 40, ctaHref: 500 } as const;

/** What the site shows today: returned until it is edited. */
export const DEFAULT_ORIGIN: OriginSection = {
  eyebrow: 'Our Origin',
  title: 'The Valley Behind Every Stem',
  text: 'Our farm sits at 3,000 meters in a valley 40 km north of Cuenca, where fertile soil, no wind, twelve hours of daylight and Andean spring water support year-round production.',
  cta: { label: 'Meet Our Farm', href: '#origin' },
  imageKey: null,
  updatedAt: null,
};

export function normalizeOriginContent(input: OriginContent): OriginContent {
  const eyebrow = input.eyebrow.trim();
  const title = input.title.trim();
  const text = input.text.trim();
  const label = input.cta.label.trim();
  const href = input.cta.href.trim();
  if (!eyebrow) throw new BusinessRuleError('Eyebrow is required');
  if (!title) throw new BusinessRuleError('Title is required');
  if (!text) throw new BusinessRuleError('Text is required');
  if (!label) throw new BusinessRuleError('Button text is required');
  assertSafeHref(href, 'Button');
  return { eyebrow, title, text, cta: { label, href } };
}

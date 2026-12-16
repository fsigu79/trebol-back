import { BusinessRuleError } from '../../../shared/domain/domain.error.js';
import { assertSafeHref } from './safe-href.js';

export { assertSafeHref } from './safe-href.js';

/**
 * Hero (carousel) slide of the trebol-web home: background image, title,
 * description and two buttons. Edited in the admin under "Home › Hero".
 */
export interface CallToAction {
  label: string;
  href: string;
}

/** What is edited in the form (the image is uploaded separately). */
export interface HeroSlideContent {
  title: string;
  text: string;
  primaryCta: CallToAction;
  secondaryCta: CallToAction;
  /** Only active ones are shown on the site. */
  isActive: boolean;
}

export interface HeroSlide extends HeroSlideContent {
  id: string;
  /** Order in the carousel: 0 = first. */
  position: number;
  /** File key in storage; null = no custom image. */
  imageKey: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/** More slides tire visitors and make the home page heavy. */
export const MAX_HERO_SLIDES = 10;

function normalizeCta(cta: CallToAction, field: string): CallToAction {
  const normalized = { label: cta.label.trim(), href: cta.href.trim() };
  if (!normalized.label)
    throw new BusinessRuleError(`${field}: text is required`);
  assertSafeHref(normalized.href, field);
  return normalized;
}

/** Cleans and validates a slide's editable content. */
export function normalizeHeroSlideContent(
  input: HeroSlideContent,
): HeroSlideContent {
  const title = input.title.trim();
  const text = input.text.trim();
  if (!title) throw new BusinessRuleError('Title is required');
  if (!text) throw new BusinessRuleError('Description is required');
  return {
    title,
    text,
    primaryCta: normalizeCta(input.primaryCta, 'Primary button'),
    secondaryCta: normalizeCta(input.secondaryCta, 'Secondary button'),
    isActive: input.isActive,
  };
}

export function assertCanAddSlide(currentCount: number): void {
  if (currentCount >= MAX_HERO_SLIDES) {
    throw new BusinessRuleError(
      `The hero allows up to ${MAX_HERO_SLIDES} slides. Delete or reuse an existing one.`,
    );
  }
}

export { assertIsPermutation } from './safe-href.js';

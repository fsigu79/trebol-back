import { BusinessRuleError } from '../../../shared/domain/domain.error.js';
import { assertSafeHref } from './safe-href.js';

/**
 * Home "How to buy" section: title, text, image, button and the paths to buy
 * (title and text of each). Edited in the admin under "Home › How to buy".
 */
export interface HowToBuyPath {
  title: string;
  text: string;
}

export interface HowToBuyContent {
  title: string;
  text: string;
  cta: { label: string; href: string };
  /** In order; the site shows them in two columns. */
  items: HowToBuyPath[];
}

export interface HowToBuySection extends HowToBuyContent {
  /** null = no custom image (the site uses its default). */
  imageKey: string | null;
  /** null = never edited: it's the default content. */
  updatedAt: Date | null;
}

export const HOW_TO_BUY_SECTION_KEY = 'home.how-to-buy';

export const MAX_HOW_TO_BUY_PATHS = 4;

export const HOW_TO_BUY_LIMITS = {
  title: 120,
  text: 600,
  ctaLabel: 40,
  ctaHref: 500,
  pathTitle: 80,
  pathText: 400,
} as const;

/** What the site shows today: returned until it is edited. */
export const DEFAULT_HOW_TO_BUY: HowToBuySection = {
  title: 'Two Paths to Your First Order',
  text: 'Whether you already import from Ecuador or are new to importing, our sales team will guide you through the next steps.',
  cta: { label: 'See How It Works', href: '#how-to-buy' },
  items: [
    {
      title: 'I Already Import From Ecuador',
      text: 'Share your details and our sales team will get in touch.',
    },
    {
      title: "I'm New to Importing",
      text: "Register as an importer in your country. We'll connect you with freight forwarders who can guide you on documents and transport.",
    },
  ],
  imageKey: null,
  updatedAt: null,
};

export function normalizeHowToBuyContent(input: HowToBuyContent): HowToBuyContent {
  const title = input.title.trim();
  const text = input.text.trim();
  const label = input.cta.label.trim();
  const href = input.cta.href.trim();
  if (!title) throw new BusinessRuleError('Title is required');
  if (!text) throw new BusinessRuleError('Text is required');
  if (!label) throw new BusinessRuleError('Button text is required');
  assertSafeHref(href, 'Button');
  if (input.items.length === 0) {
    throw new BusinessRuleError('Add at least one path');
  }
  if (input.items.length > MAX_HOW_TO_BUY_PATHS) {
    throw new BusinessRuleError(`The section allows up to ${MAX_HOW_TO_BUY_PATHS} paths`);
  }
  const items = input.items.map((item, i) => {
    const pathTitle = item.title.trim();
    const pathText = item.text.trim();
    if (!pathTitle || !pathText) {
      throw new BusinessRuleError(`Path ${i + 1} needs a title and text`);
    }
    return { title: pathTitle, text: pathText };
  });
  return { title, text, cta: { label, href }, items };
}

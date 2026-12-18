import { BusinessRuleError } from '../../../shared/domain/domain.error.js';

/**
 * "How to Buy" page (/how-to-buy): banner, the two buying paths with their steps, freight and the
 * closing call. Edited in the admin under "How to Buy". The FAQ link and the closing buttons are fixed in the site.
 */
export interface HowToBuyText {
  title: string;
  text: string;
}

/** Icons of the steps (Phosphor names, closed set). */
export const HOW_TO_BUY_STEP_ICONS = [
  'list-dashes',
  'user-check',
  'file',
  'map-trifold',
  'user-list',
  'list-checks',
  'envelope-simple',
  'chat-circle-text',
  'handshake',
  'truck',
  'airplane-tilt',
  'package',
] as const;
export type HowToBuyStepIcon = (typeof HOW_TO_BUY_STEP_ICONS)[number];

export interface HowToBuyStep extends HowToBuyText {
  icon: HowToBuyStepIcon;
}

export interface HowToBuyPageContent {
  banner: { title: string; subtitle: string };
  /** Always 2: "I already import from Ecuador" and "I'm new to importing". */
  paths: { title: string; steps: HowToBuyStep[] }[];
  /** `faqBefore` + a link to the FAQ page whose text is `faqLabel`. */
  freight: { title: string; text: string; faqBefore: string; faqLabel: string };
  closing: HowToBuyText;
}

export interface HowToBuyPage extends HowToBuyPageContent {
  /** Storage key of the banner image; null = the site uses its default. */
  bannerImage: string | null;
  /** null = never edited: it's the default content. */
  updatedAt: Date | null;
}

export const HOW_TO_BUY_PAGE_KEY = 'how-to-buy.page';

export const HOW_TO_BUY_LIMITS = {
  paths: 2,
  maxSteps: 6,
  bannerTitle: 80,
  bannerSubtitle: 300,
  title: 120,
  text: 1000,
  short: 200,
  label: 40,
} as const;

/** What the site shows today: returned until it is edited. */
export const DEFAULT_HOW_TO_BUY_PAGE: HowToBuyPage = {
  banner: {
    title: 'How to Buy',
    subtitle: 'Do you already import flowers from Ecuador? Choose your path below.',
  },
  paths: [
    {
      title: 'I Already Import From Ecuador',
      steps: [
        { icon: 'list-dashes', title: 'Share your details', text: 'Complete our short contact form or send a quote request.' },
        {
          icon: 'user-check',
          title: 'Our sales team gets in touch',
          text: 'We aim to respond within one business day and will send you our application form to set up your account.',
        },
        { icon: 'file', title: 'Receive your quote', text: "Once your application is complete, we'll prepare your quote." },
      ],
    },
    {
      title: "I'm New to Importing",
      steps: [
        {
          icon: 'map-trifold',
          title: 'Register as an importer in your country',
          text: 'This is the first requirement to bring flowers into your market.',
        },
        {
          icon: 'list-dashes',
          title: 'Share your details',
          text: "Complete our short contact form and we'll send you the contacts of freight forwarders we work with.",
        },
        {
          icon: 'user-list',
          title: 'Talk to the freight forwarder',
          text: 'They will explain the documents you need and help you with transportation.',
        },
        { icon: 'list-checks', title: 'Complete our application form.', text: 'Our sales team will send it to you to set up your account.' },
      ],
    },
  ],
  freight: {
    title: 'Air or Sea Freight',
    text: 'We work FOB Quito: for both air and sea freight, we deliver your cargo to the freight forwarder of your choice in Quito. Transportation is arranged directly between you and the freight forwarder, who can share their rates and help you choose the best option.',
    faqBefore: 'Have more questions? Read our',
    faqLabel: 'FAQ',
  },
  closing: { title: 'Ready to Start?', text: 'Our sales team is here to answer your questions.' },
  bannerImage: null,
  updatedAt: null,
};

function required(value: string, message: string): string {
  const trimmed = value.trim();
  if (!trimmed) throw new BusinessRuleError(message);
  return trimmed;
}

/** Trims everything and checks what the schema can't: counts and icons. */
export function normalizeHowToBuyPageContent(c: HowToBuyPageContent): HowToBuyPageContent {
  const L = HOW_TO_BUY_LIMITS;
  if (c.paths.length !== L.paths) throw new BusinessRuleError(`The page needs exactly ${L.paths} paths`);
  return {
    banner: { title: required(c.banner.title, 'Banner title is required'), subtitle: c.banner.subtitle.trim() },
    paths: c.paths.map((path, p) => {
      if (path.steps.length < 1 || path.steps.length > L.maxSteps) {
        throw new BusinessRuleError(`Path ${p + 1} allows 1 to ${L.maxSteps} steps`);
      }
      return {
        title: required(path.title, `Path ${p + 1} needs a title`),
        steps: path.steps.map((s, i) => {
          if (!(HOW_TO_BUY_STEP_ICONS as readonly string[]).includes(s.icon)) {
            throw new BusinessRuleError(`Unknown step icon "${s.icon}"`);
          }
          return {
            icon: s.icon,
            title: required(s.title, `Step ${i + 1} of path ${p + 1} needs a title`),
            text: required(s.text, `Step ${i + 1} of path ${p + 1} needs a text`),
          };
        }),
      };
    }),
    freight: {
      title: required(c.freight.title, 'Freight title is required'),
      text: required(c.freight.text, 'Freight text is required'),
      faqBefore: c.freight.faqBefore.trim(),
      faqLabel: required(c.freight.faqLabel, 'The FAQ link needs a text'),
    },
    closing: { title: required(c.closing.title, 'Closing title is required'), text: c.closing.text.trim() },
  };
}

import { z } from 'zod';
import { MAX_HERO_SLIDES } from '../domain/hero-slide.js';
import { MAX_PRODUCT_LINES } from '../domain/product-line.js';
import { MAX_CERTIFICATIONS } from '../domain/certifications-section.js';
import { MAX_HOW_TO_BUY_PATHS } from '../domain/how-to-buy-section.js';
import { CONTACT_LIMITS, MAX_SALES_PEOPLE } from '../domain/contact-page.js';
import { FARM_IMAGE_SLOTS, FARM_LIMITS } from '../domain/farm-page.js';
import { QUALITY_IMAGE_SLOTS, QUALITY_LIMITS, QUALITY_STEP_ICONS } from '../domain/quality-page.js';
import { HOW_TO_BUY_LIMITS, HOW_TO_BUY_STEP_ICONS } from '../domain/how-to-buy-page.js';
import { FAQ_LIMITS } from '../domain/faq-page.js';
import { CATALOG_LIMITS } from '../domain/catalog-page.js';
import {
  LEGAL_DOCUMENT_KINDS,
  LEGAL_LIMITS,
  MAX_LEGAL_SECTIONS,
  isIsoDate,
} from '../domain/legal-document.js';

const ctaSchema = z.strictObject({
  label: z.string().trim().min(1, 'Button text is required').max(40),
  href: z.string().trim().min(1, 'Button link is required').max(500),
});

/** POST and PUT of a slide. The domain validates that the link is safe. */
export const heroSlideSchema = z.strictObject({
  title: z.string().trim().min(1, 'Title is required').max(120),
  text: z.string().trim().min(1, 'Description is required').max(400),
  primaryCta: ctaSchema,
  secondaryCta: ctaSchema,
  isActive: z.boolean().default(true),
});
export type HeroSlideBody = z.infer<typeof heroSlideSchema>;

/** PUT /order: the ids of every slide in the desired order. */
export const reorderHeroSlidesSchema = z.strictObject({
  ids: z.array(z.uuid()).min(1).max(MAX_HERO_SLIDES),
});
export type ReorderHeroSlidesBody = z.infer<typeof reorderHeroSlidesSchema>;

export const slideIdSchema = z.uuid('Invalid slide id');
export const lineIdSchema = z.uuid('Invalid product line id');

/** Maximum size of a site image (slide or product line). */
export const MAX_HERO_IMAGE_BYTES = 20 * 1024 * 1024;

/** POST and PUT of a product line. The domain validates that the link is safe. */
export const productLineSchema = z.strictObject({
  name: z.string().trim().min(1, 'Name is required').max(60),
  href: z.string().trim().min(1, 'Link is required').max(500),
  linkLabel: z
    .string()
    .trim()
    .min(1, 'Link text is required')
    .max(40)
    .default('View products'),
  isActive: z.boolean().default(true),
});
export type ProductLineBody = z.infer<typeof productLineSchema>;

/** PUT of the section title and description. */
export const productLinesHeaderSchema = z.strictObject({
  title: z.string().trim().min(1, 'Title is required').max(120),
  text: z.string().trim().min(1, 'Description is required').max(400),
});
export type ProductLinesHeaderBody = z.infer<typeof productLinesHeaderSchema>;

export const reorderProductLinesSchema = z.strictObject({
  ids: z.array(z.uuid()).min(1).max(MAX_PRODUCT_LINES),
});
export type ReorderProductLinesBody = z.infer<typeof reorderProductLinesSchema>;

/** PUT of "Our Origin". The domain validates that the link is safe. */
export const originSectionSchema = z.strictObject({
  eyebrow: z.string().trim().min(1, 'Eyebrow is required').max(40),
  title: z.string().trim().min(1, 'Title is required').max(120),
  text: z.string().trim().min(1, 'Text is required').max(600),
  cta: ctaSchema,
});
export type OriginSectionBody = z.infer<typeof originSectionSchema>;

/** PUT of the certifications section. The domain validates that the link is safe. */
export const certificationsSectionSchema = z.strictObject({
  title: z.string().trim().min(1, 'Title is required').max(120),
  intro: z.string().trim().min(1, 'Intro is required').max(600),
  cta: ctaSchema,
  items: z
    .array(
      z.strictObject({
        name: z.string().trim().min(1, 'Name is required').max(60),
        text: z.string().trim().min(1, 'Text is required').max(400),
      }),
    )
    .min(1, 'Add at least one certification')
    .max(MAX_CERTIFICATIONS),
});
export type CertificationsSectionBody = z.infer<
  typeof certificationsSectionSchema
>;

/** PUT of "How to buy". The domain validates that the link is safe. */
export const howToBuySectionSchema = z.strictObject({
  title: z.string().trim().min(1, 'Title is required').max(120),
  text: z.string().trim().min(1, 'Text is required').max(600),
  cta: ctaSchema,
  items: z
    .array(
      z.strictObject({
        title: z
          .string()
          .trim()
          .min(1, 'Path title is required')
          .max(80),
        text: z
          .string()
          .trim()
          .min(1, 'Path text is required')
          .max(400),
      }),
    )
    .min(1, 'Add at least one path')
    .max(MAX_HOW_TO_BUY_PATHS),
});
export type HowToBuySectionBody = z.infer<typeof howToBuySectionSchema>;

/** "Website › Legal": legal document (banner, date and sections). */
export const legalDocumentKindSchema = z.enum(LEGAL_DOCUMENT_KINDS);
export const legalDocumentSchema = z.strictObject({
  title: z
    .string()
    .trim()
    .min(1, 'Title is required')
    .max(LEGAL_LIMITS.title),
  subtitle: z.string().trim().max(LEGAL_LIMITS.subtitle),
  lastUpdated: z
    .string()
    .trim()
    .min(1, 'Last updated date is required')
    .refine(isIsoDate, 'Last updated date must be in YYYY-MM-DD format'),
  sections: z
    .array(
      z.strictObject({
        title: z
          .string()
          .trim()
          .min(1, 'Section title is required')
          .max(LEGAL_LIMITS.sectionTitle),
        body: z
          .string()
          .trim()
          .min(1, 'Section text is required')
          .max(LEGAL_LIMITS.sectionBody),
      }),
    )
    .min(1, 'Add at least one section')
    .max(MAX_LEGAL_SECTIONS),
});
export type LegalDocumentBody = z.infer<typeof legalDocumentSchema>;

/** PUT of "Contact Us". The domain validates phone, email and duplicates. */
export const contactPageSchema = z.strictObject({
  banner: z.strictObject({
    title: z.string().trim().min(1, 'Banner title is required').max(CONTACT_LIMITS.bannerTitle),
    subtitle: z.string().trim().max(CONTACT_LIMITS.bannerSubtitle),
  }),
  team: z.strictObject({
    title: z.string().trim().min(1, 'Team title is required').max(CONTACT_LIMITS.teamTitle),
    subtitle: z.string().trim().max(CONTACT_LIMITS.teamSubtitle),
    people: z
      .array(
        z.strictObject({
          /** Missing for a person added in this edit. */
          id: z.uuid('Invalid person id').optional(),
          name: z.string().trim().min(1, 'Name is required').max(CONTACT_LIMITS.name),
          role: z.string().trim().min(1, 'Role is required').max(CONTACT_LIMITS.role),
          whatsapp: z.string().trim().min(1, 'WhatsApp is required').max(CONTACT_LIMITS.whatsapp),
          email: z.string().trim().min(1, 'Email is required').max(CONTACT_LIMITS.email),
        }),
      )
      .min(1, 'Add at least one person to the team')
      .max(MAX_SALES_PEOPLE),
  }),
  hours: z.strictObject({
    label: z.string().trim().max(CONTACT_LIMITS.hoursLabel),
    text: z.string().trim().max(CONTACT_LIMITS.hoursText),
  }),
});
export type ContactPageBody = z.infer<typeof contactPageSchema>;

export const personIdSchema = z.uuid('Invalid person id');

const farmText = (what: string, max: number) =>
  z.strictObject({
    title: z.string().trim().min(1, `${what} title is required`).max(FARM_LIMITS.title),
    text: z.string().trim().min(1, `${what} text is required`).max(max),
  });

/** PUT of "Our Farm". The domain validates links, counts and duplicates. */
export const farmPageSchema = z.strictObject({
  banner: z.strictObject({
    title: z.string().trim().min(1, 'Banner title is required').max(FARM_LIMITS.bannerTitle),
    subtitle: z.string().trim().max(FARM_LIMITS.bannerSubtitle),
  }),
  stats: z
    .array(
      z.strictObject({
        value: z.string().trim().min(1, 'Stat value is required').max(FARM_LIMITS.statValue),
        label: z.string().trim().min(1, 'Stat label is required').max(FARM_LIMITS.statLabel),
      }),
    )
    .min(1, 'Add at least one stat')
    .max(FARM_LIMITS.maxStats),
  story: z.strictObject({
    title: z.string().trim().min(1, 'Story title is required').max(FARM_LIMITS.title),
    text: z.string().trim().min(1, 'Story text is required').max(FARM_LIMITS.text),
    growing: z.strictObject({
      title: z.string().trim().min(1, 'Growing title is required').max(FARM_LIMITS.title),
      intro: z.string().trim().max(FARM_LIMITS.shortText),
      points: z
        .array(
          z.strictObject({
            label: z.string().trim().min(1, 'Point label is required').max(FARM_LIMITS.pointLabel),
            text: z.string().trim().min(1, 'Point text is required').max(FARM_LIMITS.pointText),
          }),
        )
        .min(1, 'Add at least one point')
        .max(FARM_LIMITS.maxGrowingPoints),
    }),
  }),
  pillars: z.array(farmText('Pillar', FARM_LIMITS.shortText)).length(FARM_LIMITS.pillars),
  difference: z.strictObject({
    title: z.string().trim().min(1, 'Title is required').max(FARM_LIMITS.title),
    intro: z.string().trim().max(FARM_LIMITS.shortText),
    items: z
      .array(farmText('Item', FARM_LIMITS.shortText))
      .min(1, 'Add at least one item')
      .max(FARM_LIMITS.maxDifferenceItems),
  }),
  videos: z.strictObject({
    title: z.string().trim().min(1, 'Videos title is required').max(FARM_LIMITS.title),
    text: z.string().trim().max(FARM_LIMITS.shortText),
    channel: z.strictObject({
      label: z.string().trim().min(1, 'Channel button text is required').max(FARM_LIMITS.linkLabel),
      url: z.string().trim().min(1, 'Channel link is required').max(FARM_LIMITS.url),
    }),
    items: z
      .array(
        z.strictObject({
          /** Missing for a video added in this edit. */
          id: z.uuid('Invalid video id').optional(),
          title: z.string().trim().min(1, 'Video title is required').max(FARM_LIMITS.title),
          url: z.string().trim().min(1, 'Video link is required').max(FARM_LIMITS.url),
        }),
      )
      .min(1, 'Add at least one video')
      .max(FARM_LIMITS.maxVideos),
  }),
  closing: z.strictObject({
    title: z.string().trim().min(1, 'Closing title is required').max(FARM_LIMITS.title),
    text: z.string().trim().max(FARM_LIMITS.shortText),
  }),
});
export type FarmPageBody = z.infer<typeof farmPageSchema>;

export const farmImageSlotSchema = z.enum(FARM_IMAGE_SLOTS);
export const videoIdSchema = z.uuid('Invalid video id');

const qText = (what: string) =>
  z.strictObject({
    title: z.string().trim().min(1, `${what} title is required`).max(QUALITY_LIMITS.title),
    text: z.string().trim().min(1, `${what} text is required`).max(QUALITY_LIMITS.text),
  });
const qLine = (what: string) => z.string().trim().min(1, `${what} is required`).max(QUALITY_LIMITS.short);

/** PUT of "Our Quality Standards". The domain validates counts and icons. */
export const qualityPageSchema = z.strictObject({
  banner: z.strictObject({
    title: z.string().trim().min(1, 'Banner title is required').max(QUALITY_LIMITS.bannerTitle),
    subtitle: z.string().trim().max(QUALITY_LIMITS.bannerSubtitle),
  }),
  grading: z.strictObject({
    title: z.string().trim().min(1, 'Grading title is required').max(QUALITY_LIMITS.title),
    intro: z.string().trim().max(QUALITY_LIMITS.text),
    headers: z.tuple([
      z.string().trim().min(1, 'Header is required').max(QUALITY_LIMITS.header),
      z.string().trim().min(1, 'Header is required').max(QUALITY_LIMITS.header),
    ]),
    rows: z
      .array(
        z.strictObject({
          parameter: z.string().trim().min(1, 'Parameter is required').max(QUALITY_LIMITS.cell),
          standard: z.string().trim().min(1, 'Standard is required').max(QUALITY_LIMITS.cell),
        }),
      )
      .min(1, 'Add at least one row')
      .max(QUALITY_LIMITS.maxGradingRows),
    note: z.string().trim().max(QUALITY_LIMITS.text),
  }),
  dailyControl: z.strictObject({
    items: z.array(qText('Block')).min(1, 'Add at least one block').max(QUALITY_LIMITS.maxDailyItems),
    imageAlt: z.string().trim().max(QUALITY_LIMITS.alt),
  }),
  path: z.strictObject({
    title: z.string().trim().min(1, 'Path title is required').max(QUALITY_LIMITS.title),
    text: z.string().trim().max(QUALITY_LIMITS.text),
    steps: z
      .array(qText('Step').extend({ icon: z.enum(QUALITY_STEP_ICONS) }))
      .min(1, 'Add at least one step')
      .max(QUALITY_LIMITS.maxSteps),
  }),
  coldChain: z.strictObject({
    title: z.string().trim().min(1, 'Cold chain title is required').max(QUALITY_LIMITS.title),
    text: z.string().trim().max(QUALITY_LIMITS.text),
    measures: z.array(qLine('Measure')).min(1, 'Add at least one measure').max(QUALITY_LIMITS.maxMeasures),
  }),
  traceability: z.strictObject({
    title: z.string().trim().min(1, 'Traceability title is required').max(QUALITY_LIMITS.title),
    intro: z.string().trim().max(QUALITY_LIMITS.text),
    points: z.array(qLine('Point')).min(1, 'Add at least one point').max(QUALITY_LIMITS.maxPoints),
    outro: z.string().trim().max(QUALITY_LIMITS.text),
    imageAlt: z.string().trim().max(QUALITY_LIMITS.alt),
  }),
  certifications: z.strictObject({
    title: z.string().trim().min(1, 'Certifications title is required').max(QUALITY_LIMITS.title),
    items: z
      .array(
        z.strictObject({
          name: z.string().trim().min(1, 'Name is required').max(QUALITY_LIMITS.header),
          text: z.string().trim().min(1, 'Text is required').max(QUALITY_LIMITS.text),
        }),
      )
      .length(QUALITY_LIMITS.certifications),
    affiliation: z.strictObject({
      before: z.string().trim().max(QUALITY_LIMITS.short),
      name: z.string().trim().max(QUALITY_LIMITS.header),
      after: z.string().trim().max(QUALITY_LIMITS.short),
    }),
  }),
  closing: z.strictObject({
    title: z.string().trim().min(1, 'Closing title is required').max(QUALITY_LIMITS.title),
    text: z.string().trim().max(QUALITY_LIMITS.text),
  }),
});
export type QualityPageBody = z.infer<typeof qualityPageSchema>;

export const qualityImageSlotSchema = z.enum(QUALITY_IMAGE_SLOTS);

const HB = HOW_TO_BUY_LIMITS;

/** PUT of the "How to Buy" page. The domain validates the counts too. */
export const howToBuyPageSchema = z.strictObject({
  banner: z.strictObject({
    title: z.string().trim().min(1, 'Banner title is required').max(HB.bannerTitle),
    subtitle: z.string().trim().max(HB.bannerSubtitle),
  }),
  paths: z
    .array(
      z.strictObject({
        title: z.string().trim().min(1, 'Path title is required').max(HB.title),
        steps: z
          .array(
            z.strictObject({
              icon: z.enum(HOW_TO_BUY_STEP_ICONS),
              title: z.string().trim().min(1, 'Step title is required').max(HB.title),
              text: z.string().trim().min(1, 'Step text is required').max(HB.short),
            }),
          )
          .min(1, 'Add at least one step')
          .max(HB.maxSteps),
      }),
    )
    .length(HB.paths),
  freight: z.strictObject({
    title: z.string().trim().min(1, 'Freight title is required').max(HB.title),
    text: z.string().trim().min(1, 'Freight text is required').max(HB.text),
    faqBefore: z.string().trim().max(HB.short),
    faqLabel: z.string().trim().min(1, 'The FAQ link needs a text').max(HB.label),
  }),
  closing: z.strictObject({
    title: z.string().trim().min(1, 'Closing title is required').max(HB.title),
    text: z.string().trim().max(HB.text),
  }),
});
export type HowToBuyPageBody = z.infer<typeof howToBuyPageSchema>;

/** PUT of the catalog banner. */
export const catalogPageSchema = z.strictObject({
  banner: z.strictObject({
    title: z.string().trim().min(1, 'Banner title is required').max(CATALOG_LIMITS.bannerTitle),
    subtitle: z.string().trim().max(CATALOG_LIMITS.bannerSubtitle),
  }),
});
export type CatalogPageBody = z.infer<typeof catalogPageSchema>;

/** PUT of the FAQ page. The domain checks the counts and that titles and questions don't repeat. */
export const faqPageSchema = z.strictObject({
  banner: z.strictObject({
    title: z.string().trim().min(1, 'Banner title is required').max(FAQ_LIMITS.bannerTitle),
    subtitle: z.string().trim().max(FAQ_LIMITS.bannerSubtitle),
  }),
  sections: z
    .array(
      z.strictObject({
        title: z.string().trim().min(1, 'Section title is required').max(FAQ_LIMITS.title),
        items: z
          .array(
            z.strictObject({
              question: z.string().trim().min(1, 'Question is required').max(FAQ_LIMITS.question),
              answer: z.string().trim().min(1, 'Answer is required').max(FAQ_LIMITS.answer),
            }),
          )
          .min(1, 'Add at least one question')
          .max(FAQ_LIMITS.maxQuestions),
      }),
    )
    .min(1, 'Add at least one section')
    .max(FAQ_LIMITS.maxSections),
  closing: z.strictObject({
    title: z.string().trim().min(1, 'Closing title is required').max(FAQ_LIMITS.title),
    text: z.string().trim().max(FAQ_LIMITS.text),
    ctaLabel: z.string().trim().min(1, 'The button needs a text').max(FAQ_LIMITS.label),
  }),
});
export type FaqPageBody = z.infer<typeof faqPageSchema>;

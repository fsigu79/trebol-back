import { z } from 'zod';
import { MAX_HERO_SLIDES } from '../domain/hero-slide.js';
import { MAX_PRODUCT_LINES } from '../domain/product-line.js';
import { MAX_CERTIFICATIONS } from '../domain/certifications-section.js';
import { MAX_HOW_TO_BUY_PATHS } from '../domain/how-to-buy-section.js';
import { CONTACT_LIMITS, MAX_SALES_PEOPLE } from '../domain/contact-page.js';
import { FARM_IMAGE_SLOTS, FARM_LIMITS } from '../domain/farm-page.js';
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

import { z } from 'zod';
import { MAX_HERO_SLIDES } from '../domain/hero-slide.js';
import { MAX_PRODUCT_LINES } from '../domain/product-line.js';
import { MAX_CERTIFICATIONS } from '../domain/certifications-section.js';
import { MAX_HOW_TO_BUY_PATHS } from '../domain/how-to-buy-section.js';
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

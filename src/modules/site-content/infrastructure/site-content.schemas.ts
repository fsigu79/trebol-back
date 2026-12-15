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
  label: z.string().trim().min(1, 'El texto del botón es obligatorio').max(40),
  href: z.string().trim().min(1, 'El enlace del botón es obligatorio').max(500),
});

/** POST y PUT de un slide. La forma segura del enlace la valida el dominio. */
export const heroSlideSchema = z.strictObject({
  title: z.string().trim().min(1, 'El título es obligatorio').max(120),
  text: z.string().trim().min(1, 'La descripción es obligatoria').max(400),
  primaryCta: ctaSchema,
  secondaryCta: ctaSchema,
  isActive: z.boolean().default(true),
});
export type HeroSlideBody = z.infer<typeof heroSlideSchema>;

/** PUT /order: los ids de todos los slides en el orden deseado. */
export const reorderHeroSlidesSchema = z.strictObject({
  ids: z.array(z.uuid()).min(1).max(MAX_HERO_SLIDES),
});
export type ReorderHeroSlidesBody = z.infer<typeof reorderHeroSlidesSchema>;

export const slideIdSchema = z.uuid('Id de slide inválido');
export const lineIdSchema = z.uuid('Id de línea inválido');

/** Tamaño máximo de una imagen del sitio (slide o línea). */
export const MAX_HERO_IMAGE_BYTES = 5 * 1024 * 1024;

/** POST y PUT de una línea de producto. La forma segura del enlace la valida el dominio. */
export const productLineSchema = z.strictObject({
  name: z.string().trim().min(1, 'El nombre es obligatorio').max(60),
  href: z.string().trim().min(1, 'El enlace es obligatorio').max(500),
  linkLabel: z
    .string()
    .trim()
    .min(1, 'El texto del enlace es obligatorio')
    .max(40)
    .default('View products'),
  isActive: z.boolean().default(true),
});
export type ProductLineBody = z.infer<typeof productLineSchema>;

/** PUT del título y descripción de la sección. */
export const productLinesHeaderSchema = z.strictObject({
  title: z.string().trim().min(1, 'El título es obligatorio').max(120),
  text: z.string().trim().min(1, 'La descripción es obligatoria').max(400),
});
export type ProductLinesHeaderBody = z.infer<typeof productLinesHeaderSchema>;

export const reorderProductLinesSchema = z.strictObject({
  ids: z.array(z.uuid()).min(1).max(MAX_PRODUCT_LINES),
});
export type ReorderProductLinesBody = z.infer<typeof reorderProductLinesSchema>;

/** PUT de "Our Origin". La forma segura del enlace la valida el dominio. */
export const originSectionSchema = z.strictObject({
  eyebrow: z.string().trim().min(1, 'La etiqueta es obligatoria').max(40),
  title: z.string().trim().min(1, 'El título es obligatorio').max(120),
  text: z.string().trim().min(1, 'El texto es obligatorio').max(600),
  cta: ctaSchema,
});
export type OriginSectionBody = z.infer<typeof originSectionSchema>;

/** PUT de la sección de certificaciones. La forma segura del enlace la valida el dominio. */
export const certificationsSectionSchema = z.strictObject({
  title: z.string().trim().min(1, 'El título es obligatorio').max(120),
  intro: z.string().trim().min(1, 'La introducción es obligatoria').max(600),
  cta: ctaSchema,
  items: z
    .array(
      z.strictObject({
        name: z.string().trim().min(1, 'El nombre es obligatorio').max(60),
        text: z.string().trim().min(1, 'El texto es obligatorio').max(400),
      }),
    )
    .min(1, 'Agrega al menos una certificación')
    .max(MAX_CERTIFICATIONS),
});
export type CertificationsSectionBody = z.infer<
  typeof certificationsSectionSchema
>;

/** PUT de "How to buy". La forma segura del enlace la valida el dominio. */
export const howToBuySectionSchema = z.strictObject({
  title: z.string().trim().min(1, 'El título es obligatorio').max(120),
  text: z.string().trim().min(1, 'El texto es obligatorio').max(600),
  cta: ctaSchema,
  items: z
    .array(
      z.strictObject({
        title: z
          .string()
          .trim()
          .min(1, 'El título del camino es obligatorio')
          .max(80),
        text: z
          .string()
          .trim()
          .min(1, 'El texto del camino es obligatorio')
          .max(400),
      }),
    )
    .min(1, 'Agrega al menos un camino')
    .max(MAX_HOW_TO_BUY_PATHS),
});
export type HowToBuySectionBody = z.infer<typeof howToBuySectionSchema>;

/** "Página web › Legal": documento legal (banner, fecha y secciones). */
export const legalDocumentKindSchema = z.enum(LEGAL_DOCUMENT_KINDS);
export const legalDocumentSchema = z.strictObject({
  title: z
    .string()
    .trim()
    .min(1, 'El título es obligatorio')
    .max(LEGAL_LIMITS.title),
  subtitle: z.string().trim().max(LEGAL_LIMITS.subtitle),
  lastUpdated: z
    .string()
    .trim()
    .min(1, 'La fecha de actualización es obligatoria')
    .refine(isIsoDate, 'La fecha de actualización debe tener el formato AAAA-MM-DD'),
  sections: z
    .array(
      z.strictObject({
        title: z
          .string()
          .trim()
          .min(1, 'El título de la sección es obligatorio')
          .max(LEGAL_LIMITS.sectionTitle),
        body: z
          .string()
          .trim()
          .min(1, 'El texto de la sección es obligatorio')
          .max(LEGAL_LIMITS.sectionBody),
      }),
    )
    .min(1, 'Agrega al menos una sección')
    .max(MAX_LEGAL_SECTIONS),
});
export type LegalDocumentBody = z.infer<typeof legalDocumentSchema>;

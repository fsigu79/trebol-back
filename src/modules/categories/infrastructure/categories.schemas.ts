import { z } from 'zod';
import { MAX_CATEGORY_NAME } from '../domain/category.js';

const name = z.string().trim().min(1, 'Name is required').max(MAX_CATEGORY_NAME);

/** POST /categories and PUT /categories/:id. Without `sectionId` (on PUT) the section doesn't change. */
export const categorySchema = z.strictObject({
  name,
  sectionId: z.uuid('Invalid section id').nullable().optional(),
});
export type CategoryBody = z.infer<typeof categorySchema>;

/** PATCH /categories/:id/active. */
export const categoryActiveSchema = z.strictObject({ isActive: z.boolean() });
export type CategoryActiveBody = z.infer<typeof categoryActiveSchema>;

/** PUT /categories/order: every category of the section (or without one, if null), in the new order. */
export const categoryOrderSchema = z.strictObject({
  sectionId: z.uuid('Invalid section id').nullable(),
  ids: z.array(z.uuid('Invalid category id')).max(500),
});
export type CategoryOrderBody = z.infer<typeof categoryOrderSchema>;

export const categoryIdSchema = z.uuid('Invalid category id');

/** POST /category-sections and PUT /category-sections/:id. */
export const sectionSchema = z.strictObject({ name });
export type SectionBody = z.infer<typeof sectionSchema>;

/** PUT /category-sections/order: every section, in the new order. */
export const sectionOrderSchema = z.strictObject({ ids: z.array(z.uuid('Invalid section id')).max(100) });
export type SectionOrderBody = z.infer<typeof sectionOrderSchema>;

export const sectionIdSchema = z.uuid('Invalid section id');

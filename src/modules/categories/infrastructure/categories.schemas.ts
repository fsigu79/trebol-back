import { z } from 'zod';
import { MAX_CATEGORY_NAME } from '../domain/category.js';

/** POST /categories y PUT /categories/:id. */
export const categorySchema = z.strictObject({
  name: z.string().trim().min(1, 'El nombre es obligatorio').max(MAX_CATEGORY_NAME),
});
export type CategoryBody = z.infer<typeof categorySchema>;

/** PATCH /categories/:id/active. */
export const categoryActiveSchema = z.strictObject({ isActive: z.boolean() });
export type CategoryActiveBody = z.infer<typeof categoryActiveSchema>;

export const categoryIdSchema = z.uuid('Id de categoría inválido');

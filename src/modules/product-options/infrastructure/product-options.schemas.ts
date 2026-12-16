import { z } from 'zod';
import { MAX_OPTION_DETAIL, MAX_OPTION_NAME } from '../domain/product-option.js';

const name = (field: string) =>
  z.string().trim().min(1, `${field} is required`).max(MAX_OPTION_NAME);
/** Optional: missing, null or empty become null. */
const detail = z.string().trim().max(MAX_OPTION_DETAIL).nullable().default(null);

/** POST /colors and PUT /colors/:id. */
export const colorSchema = z.strictObject({
  name: name('Name'),
  hex: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/, 'The color must use the #RRGGBB format'),
});
export type ColorBody = z.infer<typeof colorSchema>;

/** POST /stem-lengths and PUT /stem-lengths/:id. */
export const stemLengthSchema = z.strictObject({ label: name('Length'), detail });
export type StemLengthBody = z.infer<typeof stemLengthSchema>;

/** POST /box-types and PUT /box-types/:id. */
export const boxTypeSchema = z.strictObject({ name: name('Name'), detail });
export type BoxTypeBody = z.infer<typeof boxTypeSchema>;

/** PATCH /<catalog>/:id/active. */
export const optionActiveSchema = z.strictObject({ isActive: z.boolean() });
export type OptionActiveBody = z.infer<typeof optionActiveSchema>;

export const colorIdSchema = z.uuid('Invalid color id');
export const stemLengthIdSchema = z.uuid('Invalid stem length id');
export const boxTypeIdSchema = z.uuid('Invalid box type id');

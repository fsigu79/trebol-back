import { z } from 'zod';
import { MAX_OPTION_DETAIL, MAX_OPTION_NAME } from '../domain/product-option.js';

const name = (field: string) =>
  z.string().trim().min(1, `${field} es obligatorio`).max(MAX_OPTION_NAME);
/** Opcional: ausente, null o vacío quedan en null. */
const detail = z.string().trim().max(MAX_OPTION_DETAIL).nullable().default(null);

/** POST /colors y PUT /colors/:id. */
export const colorSchema = z.strictObject({
  name: name('El nombre'),
  hex: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/, 'El color debe tener el formato #RRGGBB'),
});
export type ColorBody = z.infer<typeof colorSchema>;

/** POST /stem-lengths y PUT /stem-lengths/:id. */
export const stemLengthSchema = z.strictObject({ label: name('La medida'), detail });
export type StemLengthBody = z.infer<typeof stemLengthSchema>;

/** POST /box-types y PUT /box-types/:id. */
export const boxTypeSchema = z.strictObject({ name: name('El nombre'), detail });
export type BoxTypeBody = z.infer<typeof boxTypeSchema>;

/** PATCH /<catálogo>/:id/active. */
export const optionActiveSchema = z.strictObject({ isActive: z.boolean() });
export type OptionActiveBody = z.infer<typeof optionActiveSchema>;

export const colorIdSchema = z.uuid('Id de color inválido');
export const stemLengthIdSchema = z.uuid('Id de largo de tallo inválido');
export const boxTypeIdSchema = z.uuid('Id de tipo de caja inválido');

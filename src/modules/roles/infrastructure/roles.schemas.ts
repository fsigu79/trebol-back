import { z } from 'zod';

export const roleIdSchema = z.uuid({ error: 'Invalid id' });

export const createRoleSchema = z.strictObject({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(
      /^[A-Z][A-Z0-9_]{1,49}$/,
      'Only uppercase letters, numbers and underscores (e.g. SALES_MANAGER)',
    ),
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(500).nullish(),
  permissions: z.array(z.string()).default([]),
});
export type CreateRole = z.infer<typeof createRoleSchema>;

export const updateRoleSchema = z
  .strictObject({
    name: z.string().trim().min(2).max(100),
    description: z.string().trim().max(500).nullable(),
  })
  .partial();
export type UpdateRole = z.infer<typeof updateRoleSchema>;

export const setRolePermissionsSchema = z.strictObject({
  permissions: z.array(z.string()),
});
export type SetRolePermissions = z.infer<typeof setRolePermissionsSchema>;

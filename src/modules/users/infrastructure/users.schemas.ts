import { z } from 'zod';

export const userIdSchema = z.uuid({ error: 'id inválido' });

/** Reglas de contraseña al crearla o cambiarla (no al iniciar sesión). */
export const passwordSchema = z.string().min(8, 'Mínimo 8 caracteres').max(128);

const profileFields = {
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().min(1).max(100),
  phone: z.string().trim().max(30).nullable(),
  avatarUrl: z.url().max(2048).nullable(),
};

export const createUserSchema = z.strictObject({
  email: z.email().max(255),
  password: passwordSchema,
  ...profileFields,
  phone: profileFields.phone.optional(),
  avatarUrl: profileFields.avatarUrl.optional(),
  isActive: z.boolean().optional(),
  roleIds: z.array(z.uuid()).default([]),
});
export type CreateUser = z.infer<typeof createUserSchema>;

export const updateUserSchema = z
  .strictObject({
    email: z.email().max(255),
    ...profileFields,
    isActive: z.boolean(),
  })
  .partial();
export type UpdateUser = z.infer<typeof updateUserSchema>;

export const assignRolesSchema = z.strictObject({ roleIds: z.array(z.uuid()) });
export type AssignRoles = z.infer<typeof assignRolesSchema>;

export const resetPasswordSchema = z.strictObject({ password: passwordSchema });
export type ResetPassword = z.infer<typeof resetPasswordSchema>;

export const listUsersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().trim().max(100).optional(),
  isActive: z.stringbool().optional(),
  roleId: z.uuid().optional(),
});
export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;

export const updateProfileSchema = z.strictObject(profileFields).partial();
export type UpdateProfile = z.infer<typeof updateProfileSchema>;

export const changePasswordSchema = z.strictObject({
  currentPassword: z.string().min(1),
  newPassword: passwordSchema,
});
export type ChangePassword = z.infer<typeof changePasswordSchema>;

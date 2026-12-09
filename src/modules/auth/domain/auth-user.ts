import { SUPER_ADMIN_ROLE } from '../../permissions/domain/permission-catalog.js';

/**
 * El usuario autenticado de cada petición. Se carga desde la base en cada request
 * (no desde el token), así un cambio de roles o una desactivación aplican al instante.
 */
export interface AuthUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  avatarUrl: string | null;
  roles: string[];
  permissions: string[];
}

export interface Credentials {
  userId: string;
  passwordHash: string;
  isActive: boolean;
}

export function isSuperAdmin(user: Pick<AuthUser, 'roles'>): boolean {
  return user.roles.includes(SUPER_ADMIN_ROLE);
}

export function hasPermission(user: AuthUser, permission: string): boolean {
  return isSuperAdmin(user) || user.permissions.includes(permission);
}

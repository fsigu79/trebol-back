import { SUPER_ADMIN_ROLE } from '../../permissions/domain/permission-catalog.js';

/**
 * The authenticated user of each request. Loaded from the database on every request
 * (not from the token), so a role change or a deactivation applies instantly.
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

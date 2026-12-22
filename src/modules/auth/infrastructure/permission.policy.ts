import { Policy } from '@nestjs/authorization';
import { hasPermission, type AuthUser } from '../domain/auth-user.js';

/** RBAC: a user can if any of their roles has the permission (SUPER_ADMIN can do everything). */
@Policy()
export class PermissionPolicy {
  /** True if the user has at least one of the permissions. */
  hasAny(user: AuthUser | null, permissions: readonly string[]): boolean {
    return !!user && permissions.some((permission) => hasPermission(user, permission));
  }
}

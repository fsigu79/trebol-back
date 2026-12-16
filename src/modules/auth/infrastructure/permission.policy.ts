import { Policy } from '@nestjs/authorization';
import { hasPermission, type AuthUser } from '../domain/auth-user.js';

/** RBAC: a user can if any of their roles has the permission (SUPER_ADMIN can do everything). */
@Policy()
export class PermissionPolicy {
  has(user: AuthUser | null, permission: string): boolean {
    return !!user && hasPermission(user, permission);
  }
}

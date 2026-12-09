import { Policy } from '@nestjs/authorization';
import { hasPermission, type AuthUser } from '../domain/auth-user.js';

/** RBAC: un usuario puede si alguno de sus roles tiene el permiso (SUPER_ADMIN puede todo). */
@Policy()
export class PermissionPolicy {
  has(user: AuthUser | null, permission: string): boolean {
    return !!user && hasPermission(user, permission);
  }
}

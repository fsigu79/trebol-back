import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq } from 'drizzle-orm';
import type { Database } from '../../../shared/infrastructure/database/database.js';
import {
  rolePermissions,
  roles,
  userRoles,
  users,
} from '../../../shared/infrastructure/database/schema.js';
import { ALL_PERMISSION_CODES } from '../../permissions/domain/permission-catalog.js';
import {
  isSuperAdmin,
  type AuthUser,
  type Credentials,
} from '../domain/auth-user.js';
import type { AuthUserRepository } from '../domain/auth-user.repository.js';

@Injectable()
export class DrizzleAuthUserRepository implements AuthUserRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async findActiveById(id: string): Promise<AuthUser | null> {
    const [user] = await this.db
      .select({
        id: users.id,
        email: users.email,
        firstName: users.firstName,
        lastName: users.lastName,
        avatarUrl: users.avatarUrl,
      })
      .from(users)
      .where(and(eq(users.id, id), eq(users.isActive, true)));
    if (!user) return null;

    // Roles and permissions in a single query (LEFT JOIN: a role may have no permissions).
    const rows = await this.db
      .select({ role: roles.code, permission: rolePermissions.permissionCode })
      .from(userRoles)
      .innerJoin(roles, eq(roles.id, userRoles.roleId))
      .leftJoin(rolePermissions, eq(rolePermissions.roleId, roles.id))
      .where(eq(userRoles.userId, id));

    const roleCodes = [...new Set(rows.map((r) => r.role))].sort();
    const permissions = isSuperAdmin({ roles: roleCodes })
      ? ALL_PERMISSION_CODES
      : [
          ...new Set(rows.flatMap((r) => (r.permission ? [r.permission] : []))),
        ].sort();

    return { ...user, roles: roleCodes, permissions };
  }

  async findCredentialsByEmail(email: string): Promise<Credentials | null> {
    const [row] = await this.db
      .select({
        userId: users.id,
        passwordHash: users.passwordHash,
        isActive: users.isActive,
      })
      .from(users)
      .where(eq(users.email, email));
    return row ?? null;
  }

  async recordLogin(userId: string): Promise<void> {
    await this.db
      .update(users)
      .set({ lastLoginAt: new Date() })
      .where(eq(users.id, userId));
  }

  async updatePasswordHash(
    userId: string,
    passwordHash: string,
  ): Promise<void> {
    await this.db
      .update(users)
      .set({ passwordHash })
      .where(eq(users.id, userId));
  }
}

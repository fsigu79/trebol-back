import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { asc, eq, inArray, sql } from 'drizzle-orm';
import { ConflictError } from '../../../shared/domain/domain.error.js';
import type { Database } from '../../../shared/infrastructure/database/database.js';
import { uniqueViolation } from '../../../shared/infrastructure/database/pg-errors.js';
import {
  rolePermissions,
  roles,
  userRoles,
} from '../../../shared/infrastructure/database/schema.js';
import type { NewRole, Role, RoleChanges } from '../domain/role.js';
import type { RoleRepository } from '../domain/role.repository.js';

const roleColumns = {
  id: roles.id,
  code: roles.code,
  name: roles.name,
  description: roles.description,
  isSystem: roles.isSystem,
  createdAt: roles.createdAt,
  updatedAt: roles.updatedAt,
  userCount: sql<number>`(select count(*)::int from ${userRoles} where ${userRoles.roleId} = ${roles.id})`,
};

@Injectable()
export class DrizzleRoleRepository implements RoleRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async create(input: NewRole): Promise<Role> {
    try {
      const id = await this.db.transaction(async (tx) => {
        const [row] = await tx
          .insert(roles)
          .values({
            code: input.code,
            name: input.name,
            description: input.description ?? null,
          })
          .returning({ id: roles.id });
        if (input.permissions.length > 0) {
          await tx
            .insert(rolePermissions)
            .values(
              input.permissions.map((permissionCode) => ({
                roleId: row.id,
                permissionCode,
              })),
            );
        }
        return row.id;
      });
      return (await this.findById(id))!;
    } catch (error) {
      if (uniqueViolation(error))
        throw new ConflictError(`Ya existe un rol con el código ${input.code}`);
      throw error;
    }
  }

  async findById(id: string): Promise<Role | null> {
    const [row] = await this.db
      .select(roleColumns)
      .from(roles)
      .where(eq(roles.id, id));
    if (!row) return null;
    const [role] = await this.withPermissions([row]);
    return role;
  }

  async findAll(): Promise<Role[]> {
    const rows = await this.db
      .select(roleColumns)
      .from(roles)
      .orderBy(asc(roles.name));
    return this.withPermissions(rows);
  }

  async update(id: string, changes: RoleChanges): Promise<Role | null> {
    if (Object.keys(changes).length > 0) {
      const updated = await this.db
        .update(roles)
        .set(changes)
        .where(eq(roles.id, id))
        .returning({ id: roles.id });
      if (updated.length === 0) return null;
    }
    return this.findById(id);
  }

  async setPermissions(id: string, permissionCodes: string[]): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.delete(rolePermissions).where(eq(rolePermissions.roleId, id));
      if (permissionCodes.length > 0) {
        await tx
          .insert(rolePermissions)
          .values(
            permissionCodes.map((permissionCode) => ({
              roleId: id,
              permissionCode,
            })),
          );
      }
    });
  }

  async delete(id: string): Promise<boolean> {
    const deleted = await this.db
      .delete(roles)
      .where(eq(roles.id, id))
      .returning({ id: roles.id });
    return deleted.length > 0;
  }

  /** Una sola consulta para los permisos de todos los roles (sin N+1). */
  private async withPermissions(
    rows: Omit<Role, 'permissions'>[],
  ): Promise<Role[]> {
    if (rows.length === 0) return [];
    const links = await this.db
      .select()
      .from(rolePermissions)
      .where(
        inArray(
          rolePermissions.roleId,
          rows.map((r) => r.id),
        ),
      )
      .orderBy(asc(rolePermissions.permissionCode));
    return rows.map((r) => ({
      ...r,
      permissions: links
        .filter((l) => l.roleId === r.id)
        .map((l) => l.permissionCode),
    }));
  }
}

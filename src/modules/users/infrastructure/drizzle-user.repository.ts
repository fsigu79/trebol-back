import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import {
  and,
  asc,
  count,
  desc,
  eq,
  exists,
  ilike,
  inArray,
  or,
  type SQL,
} from 'drizzle-orm';
import {
  ConflictError,
  NotFoundError,
} from '../../../shared/domain/domain.error.js';
import type { Page, PageQuery } from '../../../shared/domain/pagination.js';
import type { Database } from '../../../shared/infrastructure/database/database.js';
import {
  foreignKeyViolation,
  uniqueViolation,
} from '../../../shared/infrastructure/database/pg-errors.js';
import {
  rolePermissions,
  roles,
  userRoles,
  users,
} from '../../../shared/infrastructure/database/schema.js';
import type { RoleGrant } from '../../permissions/domain/access-rules.js';
import type { NewUser, User, UserChanges, UserFilter } from '../domain/user.js';
import type { UserRepository } from '../domain/user.repository.js';

/** Todas las columnas menos password_hash: el hash nunca sale de este repositorio salvo en findPasswordHash. */
const userColumns = {
  id: users.id,
  email: users.email,
  firstName: users.firstName,
  lastName: users.lastName,
  phone: users.phone,
  avatarUrl: users.avatarUrl,
  isActive: users.isActive,
  lastLoginAt: users.lastLoginAt,
  createdAt: users.createdAt,
  updatedAt: users.updatedAt,
};

@Injectable()
export class DrizzleUserRepository implements UserRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async create({ roleIds, ...data }: NewUser): Promise<User> {
    const id = await this.translateErrors(() =>
      this.db.transaction(async (tx) => {
        const [row] = await tx
          .insert(users)
          .values(data)
          .returning({ id: users.id });
        if (roleIds.length > 0) {
          await tx
            .insert(userRoles)
            .values(roleIds.map((roleId) => ({ userId: row.id, roleId })));
        }
        return row.id;
      }),
    );
    return (await this.findById(id))!;
  }

  async findById(id: string): Promise<User | null> {
    const [row] = await this.db
      .select(userColumns)
      .from(users)
      .where(eq(users.id, id));
    if (!row) return null;
    const [user] = await this.withRoles([row]);
    return user;
  }

  async list({
    page,
    limit,
    search,
    isActive,
    roleId,
  }: PageQuery & UserFilter): Promise<Page<User>> {
    const conditions: (SQL | undefined)[] = [];
    if (search) {
      const term = `%${search.replace(/[\\%_]/g, '\\$&')}%`;
      conditions.push(
        or(
          ilike(users.email, term),
          ilike(users.firstName, term),
          ilike(users.lastName, term),
        ),
      );
    }
    if (isActive !== undefined) conditions.push(eq(users.isActive, isActive));
    if (roleId) {
      conditions.push(
        exists(
          this.db
            .select({ one: userRoles.userId })
            .from(userRoles)
            .where(
              and(eq(userRoles.userId, users.id), eq(userRoles.roleId, roleId)),
            ),
        ),
      );
    }
    const where = and(...conditions);

    const [rows, [{ total }]] = await Promise.all([
      this.db
        .select(userColumns)
        .from(users)
        .where(where)
        .orderBy(desc(users.createdAt), asc(users.id))
        .limit(limit)
        .offset((page - 1) * limit),
      this.db.select({ total: count() }).from(users).where(where),
    ]);

    return { items: await this.withRoles(rows), total, page, limit };
  }

  async update(id: string, changes: UserChanges): Promise<User | null> {
    if (Object.keys(changes).length > 0) {
      const updated = await this.translateErrors(() =>
        this.db
          .update(users)
          .set(changes)
          .where(eq(users.id, id))
          .returning({ id: users.id }),
      );
      if (updated.length === 0) return null;
    }
    return this.findById(id);
  }

  async setRoles(id: string, roleIds: string[]): Promise<void> {
    await this.translateErrors(() =>
      this.db.transaction(async (tx) => {
        await tx.delete(userRoles).where(eq(userRoles.userId, id));
        if (roleIds.length > 0) {
          await tx
            .insert(userRoles)
            .values(roleIds.map((roleId) => ({ userId: id, roleId })));
        }
      }),
    );
  }

  async findPasswordHash(id: string): Promise<string | null> {
    const [row] = await this.db
      .select({ hash: users.passwordHash })
      .from(users)
      .where(eq(users.id, id));
    return row?.hash ?? null;
  }

  async updatePasswordHash(id: string, passwordHash: string): Promise<boolean> {
    const updated = await this.db
      .update(users)
      .set({ passwordHash })
      .where(eq(users.id, id))
      .returning({ id: users.id });
    return updated.length > 0;
  }

  async delete(id: string): Promise<boolean> {
    const deleted = await this.db
      .delete(users)
      .where(eq(users.id, id))
      .returning({ id: users.id });
    return deleted.length > 0;
  }

  async findRoleGrants(roleIds: readonly string[]): Promise<RoleGrant[]> {
    const ids = [...new Set(roleIds)];
    if (ids.length === 0) return [];
    const rows = await this.db
      .select({ id: roles.id, code: roles.code, permission: rolePermissions.permissionCode })
      .from(roles)
      .leftJoin(rolePermissions, eq(rolePermissions.roleId, roles.id))
      .where(inArray(roles.id, ids));
    const grants = new Map<string, { code: string; permissions: string[] }>();
    for (const { id, code, permission } of rows) {
      const grant = grants.get(id) ?? { code, permissions: [] };
      if (permission) grant.permissions.push(permission);
      grants.set(id, grant);
    }
    return [...grants.values()];
  }

  /** Los roles de todos los usuarios en una sola consulta (sin N+1). */
  private async withRoles(rows: Omit<User, 'roles'>[]): Promise<User[]> {
    if (rows.length === 0) return [];
    const links = await this.db
      .select({
        userId: userRoles.userId,
        id: roles.id,
        code: roles.code,
        name: roles.name,
      })
      .from(userRoles)
      .innerJoin(roles, eq(roles.id, userRoles.roleId))
      .where(
        inArray(
          userRoles.userId,
          rows.map((r) => r.id),
        ),
      )
      .orderBy(asc(roles.name));
    return rows.map((r) => ({
      ...r,
      roles: links
        .filter((l) => l.userId === r.id)
        .map(({ id, code, name }) => ({ id, code, name })),
    }));
  }

  /** Traduce las restricciones de PostgreSQL a errores del dominio. */
  private async translateErrors<T>(operation: () => Promise<T>): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      if (uniqueViolation(error))
        throw new ConflictError('Ya existe un usuario con ese email');
      if (foreignKeyViolation(error))
        throw new NotFoundError('Uno o más roles no existen');
      throw error;
    }
  }
}

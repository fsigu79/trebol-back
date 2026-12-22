/**
 * Syncs the permission catalog, creates the SUPER_ADMIN role and the first administrator.
 * It's idempotent: run it every time you add permissions to the catalog.
 *
 *   npm run db:seed
 */
import { PasswordHasher } from '@nestjs/authentication';
import { eq, notInArray, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import {
  ALL_PERMISSIONS,
  ALL_PERMISSION_CODES,
  RETIRED_PERMISSIONS,
  SUPER_ADMIN_ROLE,
} from '../../../modules/permissions/domain/permission-catalog.js';
import {
  permissions,
  rolePermissions,
  roles,
  userRoles,
  users,
} from './schema.js';

const { DATABASE_URL, SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD } = process.env;
if (!DATABASE_URL) throw new Error('DATABASE_URL is missing');

const db = drizzle({ connection: DATABASE_URL });

try {
  await db.transaction(async (tx) => {
    // 1) Permission catalog: inserts new ones, updates descriptions, deletes retired ones.
    await tx
      .insert(permissions)
      .values(
        ALL_PERMISSIONS.map(({ code, module, description }) => ({
          code,
          module,
          description,
        })),
      )
      .onConflictDoUpdate({
        target: permissions.code,
        set: {
          module: sql`excluded.per_module`,
          description: sql`excluded.per_description`,
        },
      });
    // A retired code that was split or renamed: roles that had it get its replacements
    // first, because deleting it from the catalog cascades to role_permissions.
    for (const [oldCode, replacements] of Object.entries(RETIRED_PERMISSIONS)) {
      const holders = await tx
        .select({ roleId: rolePermissions.roleId })
        .from(rolePermissions)
        .where(eq(rolePermissions.permissionCode, oldCode));
      if (holders.length === 0 || replacements.length === 0) continue;
      await tx
        .insert(rolePermissions)
        .values(
          holders.flatMap(({ roleId }) =>
            replacements.map((permissionCode) => ({ roleId, permissionCode })),
          ),
        )
        .onConflictDoNothing();
      console.log(
        `Permission ${oldCode} → ${replacements.join(', ')} (${holders.length} role(s))`,
      );
    }
    const removed = await tx
      .delete(permissions)
      .where(notInArray(permissions.code, ALL_PERMISSION_CODES))
      .returning({ code: permissions.code });
    console.log(
      `Permissions: ${ALL_PERMISSIONS.length} synced, ${removed.length} retired`,
    );

    // 2) SUPER_ADMIN role (full access, can't be deleted).
    const [superAdmin] = await tx
      .insert(roles)
      .values({
        code: SUPER_ADMIN_ROLE,
        name: 'Super administrator',
        description: 'Full system access',
        isSystem: true,
      })
      .onConflictDoUpdate({ target: roles.code, set: { isSystem: true } })
      .returning({ id: roles.id });
    console.log(`Role ${SUPER_ADMIN_ROLE} ready`);

    // 3) First administrator, only if it doesn't exist (never changes its password).
    if (!SEED_ADMIN_EMAIL || !SEED_ADMIN_PASSWORD) {
      console.log(
        'SEED_ADMIN_EMAIL/SEED_ADMIN_PASSWORD not set: no administrator created',
      );
      return;
    }
    const email = SEED_ADMIN_EMAIL.trim().toLowerCase();
    const [existing] = await tx
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email));
    if (existing) {
      console.log(`Administrator ${email} already exists`);
      return;
    }
    if (SEED_ADMIN_PASSWORD.length < 8)
      throw new Error('SEED_ADMIN_PASSWORD must be at least 8 characters');
    const [admin] = await tx
      .insert(users)
      .values({
        email,
        passwordHash: await new PasswordHasher().hash(SEED_ADMIN_PASSWORD),
        firstName: 'System',
        lastName: 'Administrator',
      })
      .returning({ id: users.id });
    await tx
      .insert(userRoles)
      .values({ userId: admin.id, roleId: superAdmin.id });
    console.log(`Administrator ${email} created with role ${SUPER_ADMIN_ROLE}`);
  });
} finally {
  await db.$client.end();
}

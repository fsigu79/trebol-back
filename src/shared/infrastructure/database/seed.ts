/**
 * Sincroniza el catálogo de permisos, crea el rol SUPER_ADMIN y el primer administrador.
 * Es idempotente: se puede ejecutar cada vez que agregas permisos al catálogo.
 *
 *   npm run db:seed
 */
import { PasswordHasher } from '@nestjs/authentication';
import { eq, notInArray, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import {
  ALL_PERMISSIONS,
  ALL_PERMISSION_CODES,
  SUPER_ADMIN_ROLE,
} from '../../../modules/permissions/domain/permission-catalog.js';
import { permissions, roles, userRoles, users } from './schema.js';

const { DATABASE_URL, SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD } = process.env;
if (!DATABASE_URL) throw new Error('Falta DATABASE_URL');

const db = drizzle({ connection: DATABASE_URL });

try {
  await db.transaction(async (tx) => {
    // 1) Catálogo de permisos: inserta los nuevos, actualiza descripciones, borra los retirados.
    await tx
      .insert(permissions)
      .values(ALL_PERMISSIONS.map((p) => ({ ...p })))
      .onConflictDoUpdate({
        target: permissions.code,
        set: {
          module: sql`excluded.per_module`,
          description: sql`excluded.per_description`,
        },
      });
    const removed = await tx
      .delete(permissions)
      .where(notInArray(permissions.code, ALL_PERMISSION_CODES))
      .returning({ code: permissions.code });
    console.log(
      `Permisos: ${ALL_PERMISSIONS.length} sincronizados, ${removed.length} retirados`,
    );

    // 2) Rol SUPER_ADMIN (acceso total, no se puede borrar).
    const [superAdmin] = await tx
      .insert(roles)
      .values({
        code: SUPER_ADMIN_ROLE,
        name: 'Super administrador',
        description: 'Acceso total al sistema',
        isSystem: true,
      })
      .onConflictDoUpdate({ target: roles.code, set: { isSystem: true } })
      .returning({ id: roles.id });
    console.log(`Rol ${SUPER_ADMIN_ROLE} listo`);

    // 3) Primer administrador, solo si no existe (nunca cambia su contraseña).
    if (!SEED_ADMIN_EMAIL || !SEED_ADMIN_PASSWORD) {
      console.log(
        'SEED_ADMIN_EMAIL/SEED_ADMIN_PASSWORD no definidos: no se crea administrador',
      );
      return;
    }
    const email = SEED_ADMIN_EMAIL.trim().toLowerCase();
    const [existing] = await tx
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email));
    if (existing) {
      console.log(`El administrador ${email} ya existe`);
      return;
    }
    if (SEED_ADMIN_PASSWORD.length < 8)
      throw new Error('SEED_ADMIN_PASSWORD debe tener al menos 8 caracteres');
    const [admin] = await tx
      .insert(users)
      .values({
        email,
        passwordHash: await new PasswordHasher().hash(SEED_ADMIN_PASSWORD),
        firstName: 'Administrador',
        lastName: 'del sistema',
      })
      .returning({ id: users.id });
    await tx
      .insert(userRoles)
      .values({ userId: admin.id, roleId: superAdmin.id });
    console.log(`Administrador ${email} creado con rol ${SUPER_ADMIN_ROLE}`);
  });
} finally {
  await db.$client.end();
}

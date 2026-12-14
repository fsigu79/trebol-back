/**
 * Cambia la contraseña del administrador por la de SEED_ADMIN_PASSWORD (.env) y cierra sus sesiones.
 * El seed nunca toca la contraseña de un administrador que ya existe; usa esto si la olvidaste
 * o si cambiaste SEED_ADMIN_PASSWORD después del primer seed. No imprime la contraseña.
 *
 *   npm run db:reset-admin-password
 */
import { PasswordHasher } from '@nestjs/authentication';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { sessions, users } from './schema.js';

const { DATABASE_URL, SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD } = process.env;
if (!DATABASE_URL) throw new Error('Falta DATABASE_URL');
if (!SEED_ADMIN_EMAIL || !SEED_ADMIN_PASSWORD)
  throw new Error('Define SEED_ADMIN_EMAIL y SEED_ADMIN_PASSWORD en .env');
if (SEED_ADMIN_PASSWORD.length < 8)
  throw new Error('SEED_ADMIN_PASSWORD debe tener al menos 8 caracteres');

const email = SEED_ADMIN_EMAIL.trim().toLowerCase();
const db = drizzle({ connection: DATABASE_URL });

try {
  const passwordHash = await new PasswordHasher().hash(SEED_ADMIN_PASSWORD);
  await db.transaction(async (tx) => {
    const [admin] = await tx
      .update(users)
      .set({ passwordHash, isActive: true })
      .where(eq(users.email, email))
      .returning({ id: users.id });
    if (!admin)
      throw new Error(`No existe el usuario ${email}: ejecuta primero npm run db:seed`);
    const closed = await tx
      .delete(sessions)
      .where(eq(sessions.userId, admin.id))
      .returning({ id: sessions.id });
    console.log(
      `Contraseña de ${email} actualizada (cuenta activa); ${closed.length} sesión(es) cerrada(s)`,
    );
  });
} finally {
  await db.$client.end();
}

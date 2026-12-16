/**
 * Sets the administrator's password to SEED_ADMIN_PASSWORD (.env) and ends their sessions.
 * The seed never touches the password of an existing administrator; use this if you forgot it
 * or changed SEED_ADMIN_PASSWORD after the first seed. It doesn't print the password.
 *
 *   npm run db:reset-admin-password
 */
import { PasswordHasher } from '@nestjs/authentication';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { sessions, users } from './schema.js';

const { DATABASE_URL, SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD } = process.env;
if (!DATABASE_URL) throw new Error('DATABASE_URL is missing');
if (!SEED_ADMIN_EMAIL || !SEED_ADMIN_PASSWORD)
  throw new Error('Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD in .env');
if (SEED_ADMIN_PASSWORD.length < 8)
  throw new Error('SEED_ADMIN_PASSWORD must be at least 8 characters');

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
      throw new Error(`User ${email} doesn't exist: run npm run db:seed first`);
    const closed = await tx
      .delete(sessions)
      .where(eq(sessions.userId, admin.id))
      .returning({ id: sessions.id });
    console.log(
      `Password for ${email} updated (account active); ${closed.length} session(s) ended`,
    );
  });
} finally {
  await db.$client.end();
}

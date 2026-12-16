import { Injectable } from '@nestjs/common';
import {
  AuthenticationStorage,
  type MfaState,
  type SessionRecord,
  type SessionStore,
} from '@nestjs/authentication';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq, lt } from 'drizzle-orm';
import type { Database } from '../../../shared/infrastructure/database/database.js';
import { sessions } from '../../../shared/infrastructure/database/schema.js';

type Row = typeof sessions.$inferSelect;

/**
 * Admin sessions in PostgreSQL: they survive restarts and work with several instances.
 * Each method follows the `SessionStore` rule (a single statement where races matter).
 */
@Injectable()
export class DrizzleSessionStore implements SessionStore {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ sessions: this });
  }

  async getSession(id: string): Promise<SessionRecord | undefined> {
    const [row] = await this.db.select().from(sessions).where(eq(sessions.id, id));
    return row ? toRecord(row) : undefined;
  }

  /** Inserts and, along the way, deletes expired ones so the table doesn't grow unbounded. */
  async createSession(record: SessionRecord): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.delete(sessions).where(lt(sessions.expiresAt, record.createdAt));
      await tx.insert(sessions).values({
        id: record.id,
        userId: record.userId,
        createdAt: record.createdAt,
        expiresAt: record.expiresAt,
        lastActiveAt: record.lastActiveAt,
        mfa: (record.mfa as Record<string, unknown> | undefined) ?? null,
        metadata: record.metadata ?? null,
      });
    });
  }

  /** Only forward and only if the session still exists (doesn't revive an ended session). */
  async touchSession(id: string, lastActiveAt: Date): Promise<void> {
    await this.db
      .update(sessions)
      .set({ lastActiveAt })
      .where(and(eq(sessions.id, id), lt(sessions.lastActiveAt, lastActiveAt)));
  }

  async deleteSession(id: string): Promise<boolean> {
    const deleted = await this.db
      .delete(sessions)
      .where(eq(sessions.id, id))
      .returning({ id: sessions.id });
    return deleted.length > 0;
  }

  async listUserSessions(userId: string): Promise<SessionRecord[]> {
    const rows = await this.db.select().from(sessions).where(eq(sessions.userId, userId));
    return rows.map(toRecord);
  }

  async deleteUserSessions(userId: string): Promise<void> {
    await this.db.delete(sessions).where(eq(sessions.userId, userId));
  }
}

/** Optional fields come back absent (undefined), never null. */
function toRecord({ mfa, metadata, ...rest }: Row): SessionRecord {
  return {
    ...rest,
    ...(mfa && { mfa: mfa as unknown as MfaState }),
    ...(metadata && { metadata }),
  };
}

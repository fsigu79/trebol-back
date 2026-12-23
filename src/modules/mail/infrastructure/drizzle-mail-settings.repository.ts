import { Inject, Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, eq, inArray } from 'drizzle-orm';
import type { Database } from '../../../shared/infrastructure/database/database.js';
import {
  mailRecipients,
  mailSettings,
  roles,
  userRoles,
  users,
} from '../../../shared/infrastructure/database/schema.js';
import {
  SECRET_CIPHER,
  type SecretCipherPort,
} from '../../../shared/application/ports/secret-cipher.port.js';
import {
  RECIPIENT_ROLES,
  SMTP_SECURITY,
  settingsUnreadable,
  type RecipientCandidate,
  type SmtpSettings,
} from '../domain/mail-settings.js';
import type { MailSettingsRepository } from '../domain/mail-settings.repository.js';

const SMTP_KEY = 'smtp';

/** SMTP settings as one encrypted JSON value in mail_settings; recipients in mail_recipients. */
@Injectable()
export class DrizzleMailSettingsRepository implements MailSettingsRepository {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    @Inject(SECRET_CIPHER) private readonly cipher: SecretCipherPort,
  ) {}

  get available(): boolean {
    return this.cipher.ready;
  }

  async findSmtp(): Promise<SmtpSettings | null> {
    const [row] = await this.db
      .select()
      .from(mailSettings)
      .where(eq(mailSettings.key, SMTP_KEY));
    if (!row) return null;
    let stored: Partial<SmtpSettings>;
    try {
      stored = JSON.parse(
        this.cipher.decrypt(row.value),
      ) as Partial<SmtpSettings>;
    } catch {
      throw settingsUnreadable();
    }
    return {
      host: String(stored.host ?? ''),
      port: Number(stored.port ?? 587),
      security: SMTP_SECURITY.includes(stored.security!)
        ? stored.security!
        : 'starttls',
      username: String(stored.username ?? ''),
      password: String(stored.password ?? ''),
      fromEmail: String(stored.fromEmail ?? ''),
      fromName: String(stored.fromName ?? ''),
    };
  }

  async saveSmtp(smtp: SmtpSettings): Promise<void> {
    const value = this.cipher.encrypt(JSON.stringify(smtp));
    await this.db
      .insert(mailSettings)
      .values({ key: SMTP_KEY, value })
      .onConflictDoUpdate({
        target: mailSettings.key,
        set: { value, updatedAt: new Date() },
      });
  }

  async listCandidates(): Promise<RecipientCandidate[]> {
    const rows = await this.db
      .select({
        id: users.id,
        firstName: users.firstName,
        lastName: users.lastName,
        email: users.email,
        role: roles.name,
      })
      .from(users)
      .innerJoin(userRoles, eq(userRoles.userId, users.id))
      .innerJoin(roles, eq(roles.id, userRoles.roleId))
      .where(
        and(
          eq(users.isActive, true),
          inArray(roles.code, [...RECIPIENT_ROLES]),
        ),
      )
      .orderBy(asc(users.firstName), asc(users.lastName), asc(roles.name));

    const byId = new Map<string, RecipientCandidate>();
    for (const row of rows) {
      const found = byId.get(row.id);
      if (found) found.roles.push(row.role);
      else
        byId.set(row.id, {
          id: row.id,
          name: `${row.firstName} ${row.lastName}`.trim(),
          email: row.email,
          roles: [row.role],
        });
    }
    return [...byId.values()];
  }

  async listRecipientIds(): Promise<string[]> {
    const rows = await this.db
      .select({ id: mailRecipients.userId })
      .from(mailRecipients);
    return rows.map((r) => r.id);
  }

  async setRecipients(userIds: string[]): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.delete(mailRecipients);
      if (userIds.length)
        await tx
          .insert(mailRecipients)
          .values(userIds.map((userId) => ({ userId })));
    });
  }
}

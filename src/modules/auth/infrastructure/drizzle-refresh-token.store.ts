import { Injectable } from '@nestjs/common';
import {
  AuthenticationStorage,
  type RefreshTokenRecord,
  type RefreshTokenStore,
} from '@nestjs/authentication';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq, isNull, lt } from 'drizzle-orm';
import type { Database } from '../../../shared/infrastructure/database/database.js';
import {
  refreshTokens,
  revokedTokenFamilies,
} from '../../../shared/infrastructure/database/schema.js';

/** Las revocaciones se guardan más que la vida máxima de una familia (30d por defecto). */
const REVOCATION_RETENTION_MS = 120 * 24 * 60 * 60 * 1000;

/**
 * Refresh tokens de @nestjs/authentication en PostgreSQL. Sobrevive a reinicios
 * y sirve con varias instancias de la API.
 */
@Injectable()
export class DrizzleRefreshTokenStore implements RefreshTokenStore {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ refreshTokens: this });
  }

  async getRefreshToken(id: string): Promise<RefreshTokenRecord | undefined> {
    const [row] = await this.db
      .select()
      .from(refreshTokens)
      .where(eq(refreshTokens.id, id));
    if (!row) return undefined;
    // Los campos opcionales vuelven ausentes (undefined), nunca null.
    const { usedAt, claims, ...rest } = row;
    return { ...rest, ...(usedAt && { usedAt }), ...(claims && { claims }) };
  }

  async saveRefreshToken(record: RefreshTokenRecord): Promise<void> {
    const now = record.createdAt;
    await this.db.transaction(async (tx) => {
      // Mantiene la tabla acotada: borra familias vencidas y revocaciones viejas.
      await tx
        .delete(refreshTokens)
        .where(lt(refreshTokens.familyExpiresAt, now));
      await tx
        .delete(revokedTokenFamilies)
        .where(
          lt(
            revokedTokenFamilies.revokedAt,
            new Date(now.getTime() - REVOCATION_RETENTION_MS),
          ),
        );
      await tx.insert(refreshTokens).values({
        id: record.id,
        familyId: record.familyId,
        userId: record.userId,
        createdAt: record.createdAt,
        expiresAt: record.expiresAt,
        familyExpiresAt: record.familyExpiresAt,
        usedAt: record.usedAt ?? null,
        claims: record.claims ?? null,
      });
    });
  }

  /** Una sola escritura condicional: de dos peticiones simultáneas, solo una gana. */
  async markRefreshTokenUsed(id: string, at: Date): Promise<boolean> {
    const updated = await this.db
      .update(refreshTokens)
      .set({ usedAt: at })
      .where(and(eq(refreshTokens.id, id), isNull(refreshTokens.usedAt)))
      .returning({ id: refreshTokens.id });
    return updated.length === 1;
  }

  async revokeRefreshTokenFamily(familyId: string): Promise<void> {
    await this.db
      .insert(revokedTokenFamilies)
      .values({ familyId })
      .onConflictDoNothing();
  }

  async isRefreshTokenFamilyRevoked(familyId: string): Promise<boolean> {
    const [row] = await this.db
      .select({ familyId: revokedTokenFamilies.familyId })
      .from(revokedTokenFamilies)
      .where(eq(revokedTokenFamilies.familyId, familyId));
    return !!row;
  }

  async revokeUserRefreshTokens(userId: string): Promise<void> {
    const families = await this.db
      .selectDistinct({ familyId: refreshTokens.familyId })
      .from(refreshTokens)
      .where(eq(refreshTokens.userId, userId));
    if (families.length > 0) {
      await this.db
        .insert(revokedTokenFamilies)
        .values(families)
        .onConflictDoNothing();
    }
  }
}

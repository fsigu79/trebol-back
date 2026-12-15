import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq } from 'drizzle-orm';
import type { Database } from '../../../shared/infrastructure/database/database.js';
import { siteSections } from '../../../shared/infrastructure/database/schema.js';
import {
  legalSectionKey,
  parseStoredLegalDate,
  type LegalDocument,
  type LegalDocumentContent,
  type LegalDocumentKind,
} from '../domain/legal-document.js';
import { DEFAULT_LEGAL_CONTENT } from '../domain/legal-document.defaults.js';
import type { LegalDocumentRepository } from '../domain/legal-document.repository.js';

/** Cada documento legal como JSON en site_sections ('legal.privacy-policy', 'legal.terms-of-use'). */
@Injectable()
export class DrizzleLegalDocumentRepository implements LegalDocumentRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async find(kind: LegalDocumentKind): Promise<LegalDocument | null> {
    const [row] = await this.db
      .select()
      .from(siteSections)
      .where(eq(siteSections.key, legalSectionKey(kind)));
    if (!row) return null;
    const stored = row.content as Partial<LegalDocumentContent>;
    const fallback = DEFAULT_LEGAL_CONTENT[kind];
    return {
      title: stored.title ?? fallback.title,
      subtitle: stored.subtitle ?? fallback.subtitle,
      // Los guardados antes como texto ("December 14, 2026") se leen como fecha.
      lastUpdated: parseStoredLegalDate(stored.lastUpdated) ?? fallback.lastUpdated,
      sections: Array.isArray(stored.sections)
        ? stored.sections.map((s) => ({ title: s.title, body: s.body }))
        : fallback.sections,
      updatedAt: row.updatedAt,
    };
  }

  async save(
    kind: LegalDocumentKind,
    input: LegalDocumentContent,
  ): Promise<LegalDocument> {
    const content = {
      title: input.title,
      subtitle: input.subtitle,
      lastUpdated: input.lastUpdated,
      sections: input.sections.map((s) => ({ title: s.title, body: s.body })),
    };
    const key = legalSectionKey(kind);
    const updatedAt = new Date();
    await this.db
      .insert(siteSections)
      .values({ key, content, updatedAt })
      .onConflictDoUpdate({
        target: siteSections.key,
        set: { content, updatedAt },
      });
    return { ...content, updatedAt };
  }
}

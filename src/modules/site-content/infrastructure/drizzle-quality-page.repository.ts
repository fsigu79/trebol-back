import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq } from 'drizzle-orm';
import type { Database } from '../../../shared/infrastructure/database/database.js';
import { siteSections } from '../../../shared/infrastructure/database/schema.js';
import {
  DEFAULT_QUALITY_PAGE,
  QUALITY_IMAGE_SLOTS,
  QUALITY_PAGE_KEY,
  type QualityPage,
} from '../domain/quality-page.js';
import type { QualityPageRepository } from '../domain/quality-page.repository.js';

type StoredQualityPage = Omit<QualityPage, 'updatedAt'>;

/**
 * "Our Quality Standards" as JSON in site_sections ('quality.page'). The whole page is written
 * at once (it is always validated in full), so reading only fills in what an older version lacked.
 */
@Injectable()
export class DrizzleQualityPageRepository implements QualityPageRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async find(): Promise<QualityPage | null> {
    const [row] = await this.db
      .select()
      .from(siteSections)
      .where(eq(siteSections.key, QUALITY_PAGE_KEY));
    if (!row) return null;
    const stored = row.content as Partial<StoredQualityPage>;
    const d = structuredClone(DEFAULT_QUALITY_PAGE);
    return {
      banner: stored.banner ?? d.banner,
      grading: stored.grading ?? d.grading,
      dailyControl: stored.dailyControl ?? d.dailyControl,
      path: stored.path ?? d.path,
      coldChain: stored.coldChain ?? d.coldChain,
      traceability: stored.traceability ?? d.traceability,
      certifications: stored.certifications ?? d.certifications,
      closing: stored.closing ?? d.closing,
      images: Object.fromEntries(
        QUALITY_IMAGE_SLOTS.map((slot) => [slot, stored.images?.[slot] ?? null]),
      ) as QualityPage['images'],
      updatedAt: row.updatedAt,
    };
  }

  async save(page: StoredQualityPage): Promise<QualityPage> {
    const content: StoredQualityPage = structuredClone({
      banner: page.banner,
      grading: page.grading,
      dailyControl: page.dailyControl,
      path: page.path,
      coldChain: page.coldChain,
      traceability: page.traceability,
      certifications: page.certifications,
      closing: page.closing,
      images: page.images,
    });
    const updatedAt = new Date();
    await this.db
      .insert(siteSections)
      .values({ key: QUALITY_PAGE_KEY, content, updatedAt })
      .onConflictDoUpdate({ target: siteSections.key, set: { content, updatedAt } });
    return { ...content, updatedAt };
  }
}

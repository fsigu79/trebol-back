import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq } from 'drizzle-orm';
import type { Database } from '../../../shared/infrastructure/database/database.js';
import { siteSections } from '../../../shared/infrastructure/database/schema.js';
import {
  DEFAULT_FAQ_PAGE,
  FAQ_PAGE_KEY,
  type FaqPage,
} from '../domain/faq-page.js';
import type { FaqPageRepository } from '../domain/faq-page.repository.js';

type StoredFaqPage = Omit<FaqPage, 'updatedAt'>;

/**
 * "FAQ" as JSON in site_sections ('faq.page'). The whole page is written at once
 * (it is always validated in full), so reading only fills in what an older version lacked.
 */
@Injectable()
export class DrizzleFaqPageRepository implements FaqPageRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async find(): Promise<FaqPage | null> {
    const [row] = await this.db
      .select()
      .from(siteSections)
      .where(eq(siteSections.key, FAQ_PAGE_KEY));
    if (!row) return null;
    const stored = row.content as Partial<StoredFaqPage>;
    const d = structuredClone(DEFAULT_FAQ_PAGE);
    return {
      banner: stored.banner ?? d.banner,
      sections: stored.sections ?? d.sections,
      closing: stored.closing ?? d.closing,
      bannerImage: stored.bannerImage ?? null,
      updatedAt: row.updatedAt,
    };
  }

  async save(page: StoredFaqPage): Promise<FaqPage> {
    const content: StoredFaqPage = structuredClone({
      banner: page.banner,
      sections: page.sections,
      closing: page.closing,
      bannerImage: page.bannerImage,
    });
    const updatedAt = new Date();
    await this.db
      .insert(siteSections)
      .values({ key: FAQ_PAGE_KEY, content, updatedAt })
      .onConflictDoUpdate({ target: siteSections.key, set: { content, updatedAt } });
    return { ...content, updatedAt };
  }
}

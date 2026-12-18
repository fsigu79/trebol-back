import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq } from 'drizzle-orm';
import type { Database } from '../../../shared/infrastructure/database/database.js';
import { siteSections } from '../../../shared/infrastructure/database/schema.js';
import {
  DEFAULT_HOW_TO_BUY_PAGE,
  HOW_TO_BUY_PAGE_KEY,
  type HowToBuyPage,
} from '../domain/how-to-buy-page.js';
import type { HowToBuyPageRepository } from '../domain/how-to-buy-page.repository.js';

type StoredHowToBuyPage = Omit<HowToBuyPage, 'updatedAt'>;

/**
 * "How to Buy" as JSON in site_sections ('how-to-buy.page'). The whole page is written at once
 * (it is always validated in full), so reading only fills in what an older version lacked.
 */
@Injectable()
export class DrizzleHowToBuyPageRepository implements HowToBuyPageRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async find(): Promise<HowToBuyPage | null> {
    const [row] = await this.db
      .select()
      .from(siteSections)
      .where(eq(siteSections.key, HOW_TO_BUY_PAGE_KEY));
    if (!row) return null;
    const stored = row.content as Partial<StoredHowToBuyPage>;
    const d = structuredClone(DEFAULT_HOW_TO_BUY_PAGE);
    return {
      banner: stored.banner ?? d.banner,
      paths: stored.paths ?? d.paths,
      freight: stored.freight ?? d.freight,
      closing: stored.closing ?? d.closing,
      bannerImage: stored.bannerImage ?? null,
      updatedAt: row.updatedAt,
    };
  }

  async save(page: StoredHowToBuyPage): Promise<HowToBuyPage> {
    const content: StoredHowToBuyPage = structuredClone({
      banner: page.banner,
      paths: page.paths,
      freight: page.freight,
      closing: page.closing,
      bannerImage: page.bannerImage,
    });
    const updatedAt = new Date();
    await this.db
      .insert(siteSections)
      .values({ key: HOW_TO_BUY_PAGE_KEY, content, updatedAt })
      .onConflictDoUpdate({ target: siteSections.key, set: { content, updatedAt } });
    return { ...content, updatedAt };
  }
}

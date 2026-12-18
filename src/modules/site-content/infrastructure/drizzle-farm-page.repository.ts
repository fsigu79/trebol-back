import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq } from 'drizzle-orm';
import type { Database } from '../../../shared/infrastructure/database/database.js';
import { siteSections } from '../../../shared/infrastructure/database/schema.js';
import {
  DEFAULT_FARM_PAGE,
  FARM_IMAGE_SLOTS,
  FARM_PAGE_KEY,
  type FarmImages,
  type FarmPage,
} from '../domain/farm-page.js';
import type { FarmPageRepository } from '../domain/farm-page.repository.js';

type StoredFarmPage = Omit<FarmPage, 'updatedAt'>;

/**
 * "Our Farm" as JSON in site_sections ('farm.page'). The whole page is written at once
 * (it is always validated in full), so reading only fills in what an older version lacked.
 */
@Injectable()
export class DrizzleFarmPageRepository implements FarmPageRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async find(): Promise<FarmPage | null> {
    const [row] = await this.db
      .select()
      .from(siteSections)
      .where(eq(siteSections.key, FARM_PAGE_KEY));
    if (!row) return null;
    const stored = row.content as Partial<StoredFarmPage>;
    const d = structuredClone(DEFAULT_FARM_PAGE);
    const images = Object.fromEntries(
      FARM_IMAGE_SLOTS.map((slot) => [slot, stored.images?.[slot] ?? null]),
    ) as FarmImages;
    return {
      banner: stored.banner ?? d.banner,
      stats: stored.stats ?? d.stats,
      story: stored.story ?? d.story,
      pillars: stored.pillars ?? d.pillars,
      difference: stored.difference ?? d.difference,
      videos: stored.videos
        ? {
            ...stored.videos,
            items: stored.videos.items.map((v) => ({ ...v, thumbnailKey: v.thumbnailKey ?? null })),
          }
        : d.videos,
      closing: stored.closing ?? d.closing,
      images,
      updatedAt: row.updatedAt,
    };
  }

  async save(page: StoredFarmPage): Promise<FarmPage> {
    const content: StoredFarmPage = structuredClone({
      banner: page.banner,
      stats: page.stats,
      story: page.story,
      pillars: page.pillars,
      difference: page.difference,
      videos: page.videos,
      closing: page.closing,
      images: page.images,
    });
    const updatedAt = new Date();
    await this.db
      .insert(siteSections)
      .values({ key: FARM_PAGE_KEY, content, updatedAt })
      .onConflictDoUpdate({ target: siteSections.key, set: { content, updatedAt } });
    return { ...content, updatedAt };
  }
}

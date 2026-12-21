import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq } from 'drizzle-orm';
import type { Database } from '../../../shared/infrastructure/database/database.js';
import { siteSections } from '../../../shared/infrastructure/database/schema.js';
import {
  DEFAULT_CATALOG_PAGE,
  CATALOG_PAGE_KEY,
  type CatalogPage,
} from '../domain/catalog-page.js';
import type { CatalogPageRepository } from '../domain/catalog-page.repository.js';

type StoredCatalogPage = Omit<CatalogPage, 'updatedAt'>;

/**
 * Catalog banner as JSON in site_sections ('catalog.page'). The whole page is written at once
 * (it is always validated in full), so reading only fills in what an older version lacked.
 */
@Injectable()
export class DrizzleCatalogPageRepository implements CatalogPageRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async find(): Promise<CatalogPage | null> {
    const [row] = await this.db
      .select()
      .from(siteSections)
      .where(eq(siteSections.key, CATALOG_PAGE_KEY));
    if (!row) return null;
    const stored = row.content as Partial<StoredCatalogPage>;
    const d = structuredClone(DEFAULT_CATALOG_PAGE);
    return {
      banner: stored.banner ?? d.banner,
      bannerImage: stored.bannerImage ?? null,
      updatedAt: row.updatedAt,
    };
  }

  async save(page: StoredCatalogPage): Promise<CatalogPage> {
    const content: StoredCatalogPage = structuredClone({
      banner: page.banner,
      bannerImage: page.bannerImage,
    });
    const updatedAt = new Date();
    await this.db
      .insert(siteSections)
      .values({ key: CATALOG_PAGE_KEY, content, updatedAt })
      .onConflictDoUpdate({
        target: siteSections.key,
        set: { content, updatedAt },
      });
    return { ...content, updatedAt };
  }
}

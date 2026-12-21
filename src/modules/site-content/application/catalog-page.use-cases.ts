import { Inject, Injectable } from '@nestjs/common';
import {
  MEDIA_STORAGE,
  type MediaStorage,
} from '../../../shared/application/ports/media-storage.port.js';
import {
  DEFAULT_CATALOG_PAGE,
  normalizeCatalogPageContent,
  type CatalogPage,
  type CatalogPageContent,
} from '../domain/catalog-page.js';
import {
  CATALOG_PAGE_REPOSITORY,
  type CatalogPageRepository,
} from '../domain/catalog-page.repository.js';

/** What trebol-web and the admin receive. bannerImageUrl null = the site uses its default banner. */
export interface CatalogPageView extends CatalogPageContent {
  bannerImageUrl: string | null;
  updatedAt: Date | null;
}

abstract class CatalogPageUseCase {
  constructor(
    @Inject(CATALOG_PAGE_REPOSITORY)
    protected readonly pages: CatalogPageRepository,
    @Inject(MEDIA_STORAGE) protected readonly media: MediaStorage,
  ) {}

  protected toView(page: CatalogPage): CatalogPageView {
    const { bannerImage, updatedAt, ...content } = page;
    return {
      ...content,
      bannerImageUrl: bannerImage ? this.media.url(bannerImage) : null,
      updatedAt,
    };
  }

  protected async current(): Promise<CatalogPage> {
    return (await this.pages.find()) ?? structuredClone(DEFAULT_CATALOG_PAGE);
  }

  protected async deleteQuietly(key: string | null | undefined): Promise<void> {
    if (!key) return;
    await this.media.delete(key).catch(() => undefined);
  }
}

/** Public (trebol-web) and admin: the page as published (or the default). */
@Injectable()
export class GetCatalogPageUseCase extends CatalogPageUseCase {
  async execute(): Promise<CatalogPageView> {
    return this.toView(await this.current());
  }
}

/** Saves the banner texts and keeps the banner image. */
@Injectable()
export class UpdateCatalogPageUseCase extends CatalogPageUseCase {
  async execute(input: CatalogPageContent): Promise<CatalogPageView> {
    const content = normalizeCatalogPageContent(input);
    const { bannerImage } = await this.current();
    return this.toView(await this.pages.save({ ...content, bannerImage }));
  }
}

@Injectable()
export class SetCatalogBannerUseCase extends CatalogPageUseCase {
  /** `imageKey`: the file the HTTP adapter just saved. If saving fails, the file is deleted. */
  async execute(imageKey: string): Promise<CatalogPageView> {
    let previousKey: string | null;
    let saved: CatalogPage;
    try {
      const page = await this.current();
      previousKey = page.bannerImage;
      saved = await this.pages.save({ ...page, bannerImage: imageKey });
    } catch (error) {
      await this.deleteQuietly(imageKey); // don't leave the new file orphaned
      throw error;
    }
    if (previousKey !== imageKey) await this.deleteQuietly(previousKey);
    return this.toView(saved);
  }
}

@Injectable()
export class RemoveCatalogBannerUseCase extends CatalogPageUseCase {
  async execute(): Promise<CatalogPageView> {
    const page = await this.current();
    const saved = await this.pages.save({ ...page, bannerImage: null });
    await this.deleteQuietly(page.bannerImage);
    return this.toView(saved);
  }
}

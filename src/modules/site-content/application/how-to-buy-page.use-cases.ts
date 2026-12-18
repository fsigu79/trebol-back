import { Inject, Injectable } from '@nestjs/common';
import {
  MEDIA_STORAGE,
  type MediaStorage,
} from '../../../shared/application/ports/media-storage.port.js';
import {
  DEFAULT_HOW_TO_BUY_PAGE,
  normalizeHowToBuyPageContent,
  type HowToBuyPage,
  type HowToBuyPageContent,
} from '../domain/how-to-buy-page.js';
import {
  HOW_TO_BUY_PAGE_REPOSITORY,
  type HowToBuyPageRepository,
} from '../domain/how-to-buy-page.repository.js';

/** What trebol-web and the admin receive. bannerImageUrl null = the site uses its default banner. */
export interface HowToBuyPageView extends HowToBuyPageContent {
  bannerImageUrl: string | null;
  updatedAt: Date | null;
}

abstract class HowToBuyPageUseCase {
  constructor(
    @Inject(HOW_TO_BUY_PAGE_REPOSITORY) protected readonly pages: HowToBuyPageRepository,
    @Inject(MEDIA_STORAGE) protected readonly media: MediaStorage,
  ) {}

  protected toView(page: HowToBuyPage): HowToBuyPageView {
    const { bannerImage, updatedAt, ...content } = page;
    return { ...content, bannerImageUrl: bannerImage ? this.media.url(bannerImage) : null, updatedAt };
  }

  protected async current(): Promise<HowToBuyPage> {
    return (await this.pages.find()) ?? structuredClone(DEFAULT_HOW_TO_BUY_PAGE);
  }

  protected async deleteQuietly(key: string | null | undefined): Promise<void> {
    if (!key) return;
    await this.media.delete(key).catch(() => undefined);
  }
}

/** Public (trebol-web) and admin: the page as published (or the default). */
@Injectable()
export class GetHowToBuyPageUseCase extends HowToBuyPageUseCase {
  async execute(): Promise<HowToBuyPageView> {
    return this.toView(await this.current());
  }
}

/** Saves all the texts and keeps the banner image. */
@Injectable()
export class UpdateHowToBuyPageUseCase extends HowToBuyPageUseCase {
  async execute(input: HowToBuyPageContent): Promise<HowToBuyPageView> {
    const content = normalizeHowToBuyPageContent(input);
    const { bannerImage } = await this.current();
    return this.toView(await this.pages.save({ ...content, bannerImage }));
  }
}

@Injectable()
export class SetHowToBuyBannerUseCase extends HowToBuyPageUseCase {
  /** `imageKey`: the file the HTTP adapter just saved. If saving fails, the file is deleted. */
  async execute(imageKey: string): Promise<HowToBuyPageView> {
    let previousKey: string | null;
    let saved: HowToBuyPage;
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
export class RemoveHowToBuyBannerUseCase extends HowToBuyPageUseCase {
  async execute(): Promise<HowToBuyPageView> {
    const page = await this.current();
    const saved = await this.pages.save({ ...page, bannerImage: null });
    await this.deleteQuietly(page.bannerImage);
    return this.toView(saved);
  }
}

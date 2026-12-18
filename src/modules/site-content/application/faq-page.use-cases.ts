import { Inject, Injectable } from '@nestjs/common';
import {
  MEDIA_STORAGE,
  type MediaStorage,
} from '../../../shared/application/ports/media-storage.port.js';
import {
  DEFAULT_FAQ_PAGE,
  normalizeFaqPageContent,
  type FaqPage,
  type FaqPageContent,
} from '../domain/faq-page.js';
import {
  FAQ_PAGE_REPOSITORY,
  type FaqPageRepository,
} from '../domain/faq-page.repository.js';

/** What trebol-web and the admin receive. bannerImageUrl null = the site uses its default banner. */
export interface FaqPageView extends FaqPageContent {
  bannerImageUrl: string | null;
  updatedAt: Date | null;
}

abstract class FaqPageUseCase {
  constructor(
    @Inject(FAQ_PAGE_REPOSITORY) protected readonly pages: FaqPageRepository,
    @Inject(MEDIA_STORAGE) protected readonly media: MediaStorage,
  ) {}

  protected toView(page: FaqPage): FaqPageView {
    const { bannerImage, updatedAt, ...content } = page;
    return { ...content, bannerImageUrl: bannerImage ? this.media.url(bannerImage) : null, updatedAt };
  }

  protected async current(): Promise<FaqPage> {
    return (await this.pages.find()) ?? structuredClone(DEFAULT_FAQ_PAGE);
  }

  protected async deleteQuietly(key: string | null | undefined): Promise<void> {
    if (!key) return;
    await this.media.delete(key).catch(() => undefined);
  }
}

/** Public (trebol-web) and admin: the page as published (or the default). */
@Injectable()
export class GetFaqPageUseCase extends FaqPageUseCase {
  async execute(): Promise<FaqPageView> {
    return this.toView(await this.current());
  }
}

/** Saves all the texts and keeps the banner image. */
@Injectable()
export class UpdateFaqPageUseCase extends FaqPageUseCase {
  async execute(input: FaqPageContent): Promise<FaqPageView> {
    const content = normalizeFaqPageContent(input);
    const { bannerImage } = await this.current();
    return this.toView(await this.pages.save({ ...content, bannerImage }));
  }
}

@Injectable()
export class SetFaqBannerUseCase extends FaqPageUseCase {
  /** `imageKey`: the file the HTTP adapter just saved. If saving fails, the file is deleted. */
  async execute(imageKey: string): Promise<FaqPageView> {
    let previousKey: string | null;
    let saved: FaqPage;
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
export class RemoveFaqBannerUseCase extends FaqPageUseCase {
  async execute(): Promise<FaqPageView> {
    const page = await this.current();
    const saved = await this.pages.save({ ...page, bannerImage: null });
    await this.deleteQuietly(page.bannerImage);
    return this.toView(saved);
  }
}

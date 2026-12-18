import { Inject, Injectable } from '@nestjs/common';
import {
  MEDIA_STORAGE,
  type MediaStorage,
} from '../../../shared/application/ports/media-storage.port.js';
import { NotFoundError } from '../../../shared/domain/domain.error.js';
import {
  DEFAULT_QUALITY_PAGE,
  QUALITY_IMAGE_SLOTS,
  isQualityImageSlot,
  normalizeQualityPageContent,
  type QualityImageSlot,
  type QualityPage,
  type QualityPageContent,
} from '../domain/quality-page.js';
import {
  QUALITY_PAGE_REPOSITORY,
  type QualityPageRepository,
} from '../domain/quality-page.repository.js';

/** What trebol-web and the admin receive. Images: null = no custom image (the site uses its default). */
export interface QualityPageView extends QualityPageContent {
  images: Record<QualityImageSlot, string | null>;
  updatedAt: Date | null;
}

abstract class QualityPageUseCase {
  constructor(
    @Inject(QUALITY_PAGE_REPOSITORY) protected readonly pages: QualityPageRepository,
    @Inject(MEDIA_STORAGE) protected readonly media: MediaStorage,
  ) {}

  protected toView(page: QualityPage): QualityPageView {
    const { images, updatedAt, ...content } = page;
    return {
      ...content,
      images: Object.fromEntries(
        QUALITY_IMAGE_SLOTS.map((s) => [s, images[s] ? this.media.url(images[s]) : null]),
      ) as QualityPageView['images'],
      updatedAt,
    };
  }

  protected async current(): Promise<QualityPage> {
    return (await this.pages.find()) ?? structuredClone(DEFAULT_QUALITY_PAGE);
  }

  protected async deleteQuietly(key: string | null | undefined): Promise<void> {
    if (!key) return;
    await this.media.delete(key).catch(() => undefined);
  }

  protected slot(value: string): QualityImageSlot {
    if (!isQualityImageSlot(value)) throw new NotFoundError(`Unknown image "${value}"`);
    return value;
  }
}

/** Public (trebol-web) and admin: the page as published (or the default). */
@Injectable()
export class GetQualityPageUseCase extends QualityPageUseCase {
  async execute(): Promise<QualityPageView> {
    return this.toView(await this.current());
  }
}

/** Saves all the texts and keeps the images. */
@Injectable()
export class UpdateQualityPageUseCase extends QualityPageUseCase {
  async execute(input: QualityPageContent): Promise<QualityPageView> {
    const content = normalizeQualityPageContent(input);
    const { images } = await this.current();
    return this.toView(await this.pages.save({ ...content, images }));
  }
}

@Injectable()
export class SetQualityImageUseCase extends QualityPageUseCase {
  /** `imageKey`: the file the HTTP adapter just saved. Unknown slot => 404 and the file is deleted. */
  async execute(slotName: string, imageKey: string): Promise<QualityPageView> {
    let previousKey: string | null;
    let saved: QualityPage;
    try {
      const slot = this.slot(slotName);
      const page = await this.current();
      previousKey = page.images[slot];
      saved = await this.pages.save({ ...page, images: { ...page.images, [slot]: imageKey } });
    } catch (error) {
      await this.deleteQuietly(imageKey); // don't leave the new file orphaned
      throw error;
    }
    if (previousKey !== imageKey) await this.deleteQuietly(previousKey);
    return this.toView(saved);
  }
}

@Injectable()
export class RemoveQualityImageUseCase extends QualityPageUseCase {
  async execute(slotName: string): Promise<QualityPageView> {
    const slot = this.slot(slotName);
    const page = await this.current();
    const saved = await this.pages.save({ ...page, images: { ...page.images, [slot]: null } });
    await this.deleteQuietly(page.images[slot]);
    return this.toView(saved);
  }
}

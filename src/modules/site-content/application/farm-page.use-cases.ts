import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import {
  MEDIA_STORAGE,
  type MediaStorage,
} from '../../../shared/application/ports/media-storage.port.js';
import { NotFoundError } from '../../../shared/domain/domain.error.js';
import {
  DEFAULT_FARM_PAGE,
  FARM_IMAGE_SLOTS,
  isFarmImageSlot,
  normalizeFarmPageContent,
  type FarmImageSlot,
  type FarmPage,
  type FarmPageContent,
  type FarmVideo,
} from '../domain/farm-page.js';
import { FARM_PAGE_REPOSITORY, type FarmPageRepository } from '../domain/farm-page.repository.js';

/** What trebol-web and the admin receive. Images: null = no custom image (the site uses its default). */
export interface FarmPageView extends Omit<FarmPageContent, 'videos'> {
  videos: Omit<FarmPageContent['videos'], 'items'> & {
    items: { id: string; title: string; url: string; thumbnailUrl: string | null }[];
  };
  images: Record<FarmImageSlot, string | null>;
  updatedAt: Date | null;
}

abstract class FarmPageUseCase {
  constructor(
    @Inject(FARM_PAGE_REPOSITORY) protected readonly pages: FarmPageRepository,
    @Inject(MEDIA_STORAGE) protected readonly media: MediaStorage,
  ) {}

  protected toView(page: FarmPage): FarmPageView {
    const url = (key: string | null) => (key ? this.media.url(key) : null);
    return {
      banner: page.banner,
      stats: page.stats,
      story: page.story,
      pillars: page.pillars,
      difference: page.difference,
      videos: {
        title: page.videos.title,
        text: page.videos.text,
        channel: page.videos.channel,
        items: page.videos.items.map((v) => ({
          id: v.id,
          title: v.title,
          url: v.url,
          thumbnailUrl: url(v.thumbnailKey),
        })),
      },
      closing: page.closing,
      images: Object.fromEntries(FARM_IMAGE_SLOTS.map((s) => [s, url(page.images[s])])) as FarmPageView['images'],
      updatedAt: page.updatedAt,
    };
  }

  protected async current(): Promise<FarmPage> {
    return (await this.pages.find()) ?? structuredClone(DEFAULT_FARM_PAGE);
  }

  protected async deleteQuietly(key: string | null | undefined): Promise<void> {
    if (!key) return;
    await this.media.delete(key).catch(() => undefined);
  }

  /** Saves a new file into the page; if anything fails (404 included), deletes the file so it isn't orphaned. */
  protected async replaceFile(
    newKey: string,
    apply: (page: FarmPage) => { page: FarmPage; previousKey: string | null },
  ): Promise<FarmPageView> {
    let previousKey: string | null;
    let saved: FarmPage;
    try {
      const result = apply(await this.current());
      previousKey = result.previousKey;
      saved = await this.pages.save(result.page);
    } catch (error) {
      await this.deleteQuietly(newKey);
      throw error;
    }
    if (previousKey !== newKey) await this.deleteQuietly(previousKey);
    return this.toView(saved);
  }

  protected slot(value: string): FarmImageSlot {
    if (!isFarmImageSlot(value)) throw new NotFoundError(`Unknown image "${value}"`);
    return value;
  }

  protected video(page: FarmPage, videoId: string): FarmVideo {
    const video = page.videos.items.find((v) => v.id === videoId);
    if (!video) throw new NotFoundError('That video is no longer on the page');
    return video;
  }
}

/** Public (trebol-web) and admin: the page as published (or the default). */
@Injectable()
export class GetFarmPageUseCase extends FarmPageUseCase {
  async execute(): Promise<FarmPageView> {
    return this.toView(await this.current());
  }
}

/**
 * Saves all the texts. A video with a known id keeps its thumbnail; one without an id
 * (or with an unknown one) is new. The thumbnails of removed videos are deleted. Images are kept.
 */
@Injectable()
export class UpdateFarmPageUseCase extends FarmPageUseCase {
  async execute(input: FarmPageContent): Promise<FarmPageView> {
    const content = normalizeFarmPageContent(input);
    const page = await this.current();
    const previous = new Map(page.videos.items.map((v) => [v.id, v]));
    const items: FarmVideo[] = content.videos.items.map((v) => {
      const existing = v.id ? previous.get(v.id) : undefined;
      return { id: existing?.id ?? randomUUID(), title: v.title, url: v.url, thumbnailKey: existing?.thumbnailKey ?? null };
    });
    const saved = await this.pages.save({
      ...content,
      videos: { ...content.videos, items },
      images: page.images,
    });
    const kept = new Set(items.map((v) => v.id));
    for (const removed of page.videos.items.filter((v) => !kept.has(v.id))) {
      await this.deleteQuietly(removed.thumbnailKey);
    }
    return this.toView(saved);
  }
}

@Injectable()
export class SetFarmImageUseCase extends FarmPageUseCase {
  /** `imageKey`: the file the HTTP adapter just saved. Unknown slot => 404 and the file is deleted. */
  execute(slotName: string, imageKey: string): Promise<FarmPageView> {
    return this.replaceFile(imageKey, (page) => {
      const slot = this.slot(slotName);
      return { previousKey: page.images[slot], page: { ...page, images: { ...page.images, [slot]: imageKey } } };
    });
  }
}

@Injectable()
export class RemoveFarmImageUseCase extends FarmPageUseCase {
  async execute(slotName: string): Promise<FarmPageView> {
    const slot = this.slot(slotName);
    const page = await this.current();
    const saved = await this.pages.save({ ...page, images: { ...page.images, [slot]: null } });
    await this.deleteQuietly(page.images[slot]);
    return this.toView(saved);
  }
}

@Injectable()
export class SetFarmVideoThumbnailUseCase extends FarmPageUseCase {
  /** Video not on the page => 404 and the file is deleted. */
  execute(videoId: string, imageKey: string): Promise<FarmPageView> {
    return this.replaceFile(imageKey, (page) => {
      const previousKey = this.video(page, videoId).thumbnailKey;
      return { previousKey, page: withThumbnail(page, videoId, imageKey) };
    });
  }
}

@Injectable()
export class RemoveFarmVideoThumbnailUseCase extends FarmPageUseCase {
  async execute(videoId: string): Promise<FarmPageView> {
    const page = await this.current();
    const previousKey = this.video(page, videoId).thumbnailKey;
    const saved = await this.pages.save(withThumbnail(page, videoId, null));
    await this.deleteQuietly(previousKey);
    return this.toView(saved);
  }
}

function withThumbnail(page: FarmPage, videoId: string, thumbnailKey: string | null): FarmPage {
  return {
    ...page,
    videos: {
      ...page.videos,
      items: page.videos.items.map((v) => (v.id === videoId ? { ...v, thumbnailKey } : v)),
    },
  };
}

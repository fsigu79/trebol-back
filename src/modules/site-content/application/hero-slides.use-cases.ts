import { Inject, Injectable } from '@nestjs/common';
import { NotFoundError } from '../../../shared/domain/domain.error.js';
import {
  MEDIA_STORAGE,
  type MediaStorage,
} from '../../../shared/application/ports/media-storage.port.js';
import {
  assertCanAddSlide,
  assertIsPermutation,
  normalizeHeroSlideContent,
  type HeroSlide,
  type HeroSlideContent,
} from '../domain/hero-slide.js';
import {
  HERO_SLIDE_REPOSITORY,
  type HeroSlideRepository,
} from '../domain/hero-slide.repository.js';

/** What trebol-web and the admin receive: the slide with the public URL of its image. */
export interface HeroSlideView extends HeroSlideContent {
  id: string;
  position: number;
  /** null = no custom image. */
  imageUrl: string | null;
  updatedAt: Date;
}

abstract class HeroSlideUseCase {
  constructor(
    @Inject(HERO_SLIDE_REPOSITORY) protected readonly slides: HeroSlideRepository,
    @Inject(MEDIA_STORAGE) protected readonly media: MediaStorage,
  ) {}

  protected toView(slide: HeroSlide): HeroSlideView {
    return {
      id: slide.id,
      position: slide.position,
      isActive: slide.isActive,
      title: slide.title,
      text: slide.text,
      primaryCta: slide.primaryCta,
      secondaryCta: slide.secondaryCta,
      imageUrl: slide.imageKey ? this.media.url(slide.imageKey) : null,
      updatedAt: slide.updatedAt,
    };
  }

  protected async require(id: string): Promise<HeroSlide> {
    const slide = await this.slides.findById(id);
    if (!slide) throw notFound();
    return slide;
  }

  /** Deleting an old file is cleanup: if it fails, the user's change must not fail. */
  protected async deleteQuietly(key: string | null): Promise<void> {
    if (!key) return;
    await this.media.delete(key).catch(() => undefined);
  }
}

const notFound = () => new NotFoundError('The slide does not exist or was already deleted');

/** Public (trebol-web): only active ones, in order. */
@Injectable()
export class ListPublishedHeroSlidesUseCase extends HeroSlideUseCase {
  async execute(): Promise<HeroSlideView[]> {
    const slides = await this.slides.list();
    return slides.filter((s) => s.isActive).map((s) => this.toView(s));
  }
}

/** Admin: all of them, active and inactive, in order. */
@Injectable()
export class ListHeroSlidesUseCase extends HeroSlideUseCase {
  async execute(): Promise<HeroSlideView[]> {
    return (await this.slides.list()).map((s) => this.toView(s));
  }
}

@Injectable()
export class GetHeroSlideUseCase extends HeroSlideUseCase {
  async execute(id: string): Promise<HeroSlideView> {
    return this.toView(await this.require(id));
  }
}

@Injectable()
export class CreateHeroSlideUseCase extends HeroSlideUseCase {
  async execute(input: HeroSlideContent): Promise<HeroSlideView> {
    const content = normalizeHeroSlideContent(input);
    assertCanAddSlide(await this.slides.count());
    return this.toView(await this.slides.create(content));
  }
}

@Injectable()
export class UpdateHeroSlideUseCase extends HeroSlideUseCase {
  async execute(id: string, input: HeroSlideContent): Promise<HeroSlideView> {
    const content = normalizeHeroSlideContent(input);
    const saved = await this.slides.update(id, content);
    if (!saved) throw notFound();
    return this.toView(saved);
  }
}

@Injectable()
export class DeleteHeroSlideUseCase extends HeroSlideUseCase {
  async execute(id: string): Promise<void> {
    const deleted = await this.slides.delete(id);
    if (!deleted) throw notFound();
    await this.deleteQuietly(deleted.imageKey);
  }
}

@Injectable()
export class SetHeroSlideImageUseCase extends HeroSlideUseCase {
  /** `imageKey`: the file the HTTP adapter just saved. */
  async execute(id: string, imageKey: string): Promise<HeroSlideView> {
    let saved: HeroSlide | null;
    let previousKey: string | null;
    try {
      previousKey = (await this.require(id)).imageKey;
      saved = await this.slides.update(id, { imageKey });
      if (!saved) throw notFound(); // deleted while uploading
    } catch (error) {
      await this.deleteQuietly(imageKey); // don't leave the new file orphaned
      throw error;
    }
    if (previousKey !== imageKey) await this.deleteQuietly(previousKey);
    return this.toView(saved);
  }
}

@Injectable()
export class RemoveHeroSlideImageUseCase extends HeroSlideUseCase {
  async execute(id: string): Promise<HeroSlideView> {
    const { imageKey } = await this.require(id);
    const saved = await this.slides.update(id, { imageKey: null });
    if (!saved) throw notFound();
    await this.deleteQuietly(imageKey);
    return this.toView(saved);
  }
}

@Injectable()
export class ReorderHeroSlidesUseCase extends HeroSlideUseCase {
  async execute(orderedIds: string[]): Promise<HeroSlideView[]> {
    const existing = await this.slides.list();
    assertIsPermutation(
      existing.map((s) => s.id),
      orderedIds,
    );
    return (await this.slides.reorder(orderedIds)).map((s) => this.toView(s));
  }
}

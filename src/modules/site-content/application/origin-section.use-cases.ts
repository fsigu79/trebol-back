import { Inject, Injectable } from '@nestjs/common';
import {
  MEDIA_STORAGE,
  type MediaStorage,
} from '../../../shared/application/ports/media-storage.port.js';
import {
  DEFAULT_ORIGIN,
  normalizeOriginContent,
  type OriginContent,
  type OriginSection,
} from '../domain/origin-section.js';
import {
  ORIGIN_SECTION_REPOSITORY,
  type OriginSectionRepository,
} from '../domain/origin-section.repository.js';

/** What trebol-web and the admin receive. */
export interface OriginSectionView extends OriginContent {
  /** null = no custom image: the site uses its default. */
  imageUrl: string | null;
  updatedAt: Date | null;
}

abstract class OriginUseCase {
  constructor(
    @Inject(ORIGIN_SECTION_REPOSITORY) protected readonly sections: OriginSectionRepository,
    @Inject(MEDIA_STORAGE) protected readonly media: MediaStorage,
  ) {}

  protected toView(section: OriginSection): OriginSectionView {
    return {
      eyebrow: section.eyebrow,
      title: section.title,
      text: section.text,
      cta: { label: section.cta.label, href: section.cta.href },
      imageUrl: section.imageKey ? this.media.url(section.imageKey) : null,
      updatedAt: section.updatedAt,
    };
  }

  protected async current(): Promise<OriginSection> {
    return (await this.sections.find()) ?? DEFAULT_ORIGIN;
  }

  protected async deleteQuietly(key: string | null): Promise<void> {
    if (!key) return;
    await this.media.delete(key).catch(() => undefined);
  }
}

/** Public (trebol-web) and admin: the section as published (or the default). */
@Injectable()
export class GetOriginSectionUseCase extends OriginUseCase {
  async execute(): Promise<OriginSectionView> {
    return this.toView(await this.current());
  }
}

@Injectable()
export class UpdateOriginSectionUseCase extends OriginUseCase {
  async execute(input: OriginContent): Promise<OriginSectionView> {
    return this.toView(await this.sections.saveContent(normalizeOriginContent(input)));
  }
}

@Injectable()
export class SetOriginImageUseCase extends OriginUseCase {
  /** `imageKey`: the file the HTTP adapter just saved. */
  async execute(imageKey: string): Promise<OriginSectionView> {
    let previousKey: string | null;
    let saved: OriginSection;
    try {
      previousKey = (await this.current()).imageKey;
      saved = await this.sections.saveImage(imageKey);
    } catch (error) {
      await this.deleteQuietly(imageKey); // don't leave the new file orphaned
      throw error;
    }
    if (previousKey !== imageKey) await this.deleteQuietly(previousKey);
    return this.toView(saved);
  }
}

@Injectable()
export class RemoveOriginImageUseCase extends OriginUseCase {
  async execute(): Promise<OriginSectionView> {
    const { imageKey } = await this.current();
    const saved = await this.sections.saveImage(null);
    await this.deleteQuietly(imageKey);
    return this.toView(saved);
  }
}

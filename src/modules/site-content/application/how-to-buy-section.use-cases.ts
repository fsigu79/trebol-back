import { Inject, Injectable } from '@nestjs/common';
import {
  MEDIA_STORAGE,
  type MediaStorage,
} from '../../../shared/application/ports/media-storage.port.js';
import {
  DEFAULT_HOW_TO_BUY,
  normalizeHowToBuyContent,
  type HowToBuyContent,
  type HowToBuySection,
} from '../domain/how-to-buy-section.js';
import {
  HOW_TO_BUY_SECTION_REPOSITORY,
  type HowToBuySectionRepository,
} from '../domain/how-to-buy-section.repository.js';

/** Lo que reciben trebol-web y el admin. */
export interface HowToBuySectionView extends HowToBuyContent {
  /** null = sin imagen propia: el sitio usa la suya por defecto. */
  imageUrl: string | null;
  updatedAt: Date | null;
}

abstract class HowToBuyUseCase {
  constructor(
    @Inject(HOW_TO_BUY_SECTION_REPOSITORY)
    protected readonly sections: HowToBuySectionRepository,
    @Inject(MEDIA_STORAGE) protected readonly media: MediaStorage,
  ) {}

  protected toView(section: HowToBuySection): HowToBuySectionView {
    return {
      title: section.title,
      text: section.text,
      cta: { label: section.cta.label, href: section.cta.href },
      items: section.items.map((item) => ({ title: item.title, text: item.text })),
      imageUrl: section.imageKey ? this.media.url(section.imageKey) : null,
      updatedAt: section.updatedAt,
    };
  }

  protected async current(): Promise<HowToBuySection> {
    return (await this.sections.find()) ?? DEFAULT_HOW_TO_BUY;
  }

  protected async deleteQuietly(key: string | null): Promise<void> {
    if (!key) return;
    await this.media.delete(key).catch(() => undefined);
  }
}

/** Público (trebol-web) y admin: la sección tal como está publicada (o la por defecto). */
@Injectable()
export class GetHowToBuySectionUseCase extends HowToBuyUseCase {
  async execute(): Promise<HowToBuySectionView> {
    return this.toView(await this.current());
  }
}

@Injectable()
export class UpdateHowToBuySectionUseCase extends HowToBuyUseCase {
  async execute(input: HowToBuyContent): Promise<HowToBuySectionView> {
    return this.toView(await this.sections.saveContent(normalizeHowToBuyContent(input)));
  }
}

@Injectable()
export class SetHowToBuyImageUseCase extends HowToBuyUseCase {
  /** `imageKey`: el archivo que el adaptador HTTP acaba de guardar. */
  async execute(imageKey: string): Promise<HowToBuySectionView> {
    let previousKey: string | null;
    let saved: HowToBuySection;
    try {
      previousKey = (await this.current()).imageKey;
      saved = await this.sections.saveImage(imageKey);
    } catch (error) {
      await this.deleteQuietly(imageKey); // no dejar el archivo nuevo huérfano
      throw error;
    }
    if (previousKey !== imageKey) await this.deleteQuietly(previousKey);
    return this.toView(saved);
  }
}

@Injectable()
export class RemoveHowToBuyImageUseCase extends HowToBuyUseCase {
  async execute(): Promise<HowToBuySectionView> {
    const { imageKey } = await this.current();
    const saved = await this.sections.saveImage(null);
    await this.deleteQuietly(imageKey);
    return this.toView(saved);
  }
}

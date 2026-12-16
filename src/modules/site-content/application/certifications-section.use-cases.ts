import { Inject, Injectable } from '@nestjs/common';
import {
  MEDIA_STORAGE,
  type MediaStorage,
} from '../../../shared/application/ports/media-storage.port.js';
import {
  DEFAULT_CERTIFICATIONS,
  normalizeCertificationsContent,
  type CertificationsContent,
  type CertificationsSection,
} from '../domain/certifications-section.js';
import {
  CERTIFICATIONS_SECTION_REPOSITORY,
  type CertificationsSectionRepository,
} from '../domain/certifications-section.repository.js';

/** What trebol-web and the admin receive. */
export interface CertificationsSectionView extends CertificationsContent {
  /** null = no custom image: the site uses its default. */
  imageUrl: string | null;
  updatedAt: Date | null;
}

abstract class CertificationsUseCase {
  constructor(
    @Inject(CERTIFICATIONS_SECTION_REPOSITORY)
    protected readonly sections: CertificationsSectionRepository,
    @Inject(MEDIA_STORAGE) protected readonly media: MediaStorage,
  ) {}

  protected toView(section: CertificationsSection): CertificationsSectionView {
    return {
      title: section.title,
      intro: section.intro,
      cta: { label: section.cta.label, href: section.cta.href },
      items: section.items.map((item) => ({ name: item.name, text: item.text })),
      imageUrl: section.imageKey ? this.media.url(section.imageKey) : null,
      updatedAt: section.updatedAt,
    };
  }

  protected async current(): Promise<CertificationsSection> {
    return (await this.sections.find()) ?? DEFAULT_CERTIFICATIONS;
  }

  protected async deleteQuietly(key: string | null): Promise<void> {
    if (!key) return;
    await this.media.delete(key).catch(() => undefined);
  }
}

/** Public (trebol-web) and admin: the section as published (or the default). */
@Injectable()
export class GetCertificationsSectionUseCase extends CertificationsUseCase {
  async execute(): Promise<CertificationsSectionView> {
    return this.toView(await this.current());
  }
}

@Injectable()
export class UpdateCertificationsSectionUseCase extends CertificationsUseCase {
  async execute(input: CertificationsContent): Promise<CertificationsSectionView> {
    return this.toView(await this.sections.saveContent(normalizeCertificationsContent(input)));
  }
}

@Injectable()
export class SetCertificationsImageUseCase extends CertificationsUseCase {
  /** `imageKey`: the file the HTTP adapter just saved. */
  async execute(imageKey: string): Promise<CertificationsSectionView> {
    let previousKey: string | null;
    let saved: CertificationsSection;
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
export class RemoveCertificationsImageUseCase extends CertificationsUseCase {
  async execute(): Promise<CertificationsSectionView> {
    const { imageKey } = await this.current();
    const saved = await this.sections.saveImage(null);
    await this.deleteQuietly(imageKey);
    return this.toView(saved);
  }
}

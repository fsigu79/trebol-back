import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq } from 'drizzle-orm';
import type { Database } from '../../../shared/infrastructure/database/database.js';
import { siteSections } from '../../../shared/infrastructure/database/schema.js';
import {
  CERTIFICATIONS_SECTION_KEY,
  DEFAULT_CERTIFICATIONS,
  type CertificationsContent,
  type CertificationsSection,
} from '../domain/certifications-section.js';
import type { CertificationsSectionRepository } from '../domain/certifications-section.repository.js';

/** Lo que se guarda en site_sections.content (JSON). */
interface StoredCertifications extends CertificationsContent {
  imageKey: string | null;
}

/** Certificaciones como JSON en site_sections ('home.certifications'). */
@Injectable()
export class DrizzleCertificationsSectionRepository implements CertificationsSectionRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async find(): Promise<CertificationsSection | null> {
    const [row] = await this.db
      .select()
      .from(siteSections)
      .where(eq(siteSections.key, CERTIFICATIONS_SECTION_KEY));
    if (!row) return null;
    const stored = row.content as Partial<StoredCertifications>;
    return {
      title: stored.title ?? DEFAULT_CERTIFICATIONS.title,
      intro: stored.intro ?? DEFAULT_CERTIFICATIONS.intro,
      cta: {
        label: stored.cta?.label ?? DEFAULT_CERTIFICATIONS.cta.label,
        href: stored.cta?.href ?? DEFAULT_CERTIFICATIONS.cta.href,
      },
      items: Array.isArray(stored.items)
        ? stored.items.map((item) => ({ name: item.name, text: item.text }))
        : DEFAULT_CERTIFICATIONS.items,
      imageKey: stored.imageKey ?? null,
      updatedAt: row.updatedAt,
    };
  }

  async saveContent(content: CertificationsContent): Promise<CertificationsSection> {
    const current = (await this.find()) ?? DEFAULT_CERTIFICATIONS;
    return this.write({ ...content, imageKey: current.imageKey });
  }

  async saveImage(imageKey: string | null): Promise<CertificationsSection> {
    const { title, intro, cta, items } = (await this.find()) ?? DEFAULT_CERTIFICATIONS;
    return this.write({ title, intro, cta, items, imageKey });
  }

  private async write(stored: StoredCertifications): Promise<CertificationsSection> {
    const content = {
      title: stored.title,
      intro: stored.intro,
      cta: { label: stored.cta.label, href: stored.cta.href },
      items: stored.items.map((item) => ({ name: item.name, text: item.text })),
      imageKey: stored.imageKey,
    };
    const updatedAt = new Date();
    await this.db
      .insert(siteSections)
      .values({ key: CERTIFICATIONS_SECTION_KEY, content, updatedAt })
      .onConflictDoUpdate({ target: siteSections.key, set: { content, updatedAt } });
    return { ...content, updatedAt };
  }
}

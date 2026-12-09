import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq } from 'drizzle-orm';
import type { Database } from '../../../shared/infrastructure/database/database.js';
import { siteSections } from '../../../shared/infrastructure/database/schema.js';
import {
  DEFAULT_ORIGIN,
  ORIGIN_SECTION_KEY,
  type OriginContent,
  type OriginSection,
} from '../domain/origin-section.js';
import type { OriginSectionRepository } from '../domain/origin-section.repository.js';

/** Lo que se guarda en site_sections.content (JSON). */
interface StoredOrigin extends OriginContent {
  imageKey: string | null;
}

/** "Our Origin" como JSON en site_sections ('home.origin'). */
@Injectable()
export class DrizzleOriginSectionRepository implements OriginSectionRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async find(): Promise<OriginSection | null> {
    const [row] = await this.db
      .select()
      .from(siteSections)
      .where(eq(siteSections.key, ORIGIN_SECTION_KEY));
    if (!row) return null;
    const stored = row.content as Partial<StoredOrigin>;
    return {
      eyebrow: stored.eyebrow ?? DEFAULT_ORIGIN.eyebrow,
      title: stored.title ?? DEFAULT_ORIGIN.title,
      text: stored.text ?? DEFAULT_ORIGIN.text,
      cta: {
        label: stored.cta?.label ?? DEFAULT_ORIGIN.cta.label,
        href: stored.cta?.href ?? DEFAULT_ORIGIN.cta.href,
      },
      imageKey: stored.imageKey ?? null,
      updatedAt: row.updatedAt,
    };
  }

  async saveContent(content: OriginContent): Promise<OriginSection> {
    const current = (await this.find()) ?? DEFAULT_ORIGIN;
    return this.write({ ...content, imageKey: current.imageKey });
  }

  async saveImage(imageKey: string | null): Promise<OriginSection> {
    const { eyebrow, title, text, cta } = (await this.find()) ?? DEFAULT_ORIGIN;
    return this.write({ eyebrow, title, text, cta, imageKey });
  }

  private async write(stored: StoredOrigin): Promise<OriginSection> {
    const content = {
      eyebrow: stored.eyebrow,
      title: stored.title,
      text: stored.text,
      cta: { label: stored.cta.label, href: stored.cta.href },
      imageKey: stored.imageKey,
    };
    const updatedAt = new Date();
    await this.db
      .insert(siteSections)
      .values({ key: ORIGIN_SECTION_KEY, content, updatedAt })
      .onConflictDoUpdate({ target: siteSections.key, set: { content, updatedAt } });
    return { ...content, updatedAt };
  }
}

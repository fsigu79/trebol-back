import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq } from 'drizzle-orm';
import type { Database } from '../../../shared/infrastructure/database/database.js';
import { siteSections } from '../../../shared/infrastructure/database/schema.js';
import {
  HOW_TO_BUY_SECTION_KEY,
  DEFAULT_HOW_TO_BUY,
  type HowToBuyContent,
  type HowToBuySection,
} from '../domain/how-to-buy-section.js';
import type { HowToBuySectionRepository } from '../domain/how-to-buy-section.repository.js';

/** Lo que se guarda en site_sections.content (JSON). */
interface StoredHowToBuy extends HowToBuyContent {
  imageKey: string | null;
}

/** "How to buy" como JSON en site_sections ('home.how-to-buy'). */
@Injectable()
export class DrizzleHowToBuySectionRepository implements HowToBuySectionRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async find(): Promise<HowToBuySection | null> {
    const [row] = await this.db
      .select()
      .from(siteSections)
      .where(eq(siteSections.key, HOW_TO_BUY_SECTION_KEY));
    if (!row) return null;
    const stored = row.content as Partial<StoredHowToBuy>;
    return {
      title: stored.title ?? DEFAULT_HOW_TO_BUY.title,
      text: stored.text ?? DEFAULT_HOW_TO_BUY.text,
      cta: {
        label: stored.cta?.label ?? DEFAULT_HOW_TO_BUY.cta.label,
        href: stored.cta?.href ?? DEFAULT_HOW_TO_BUY.cta.href,
      },
      items: Array.isArray(stored.items)
        ? stored.items.map((item) => ({ title: item.title, text: item.text }))
        : DEFAULT_HOW_TO_BUY.items,
      imageKey: stored.imageKey ?? null,
      updatedAt: row.updatedAt,
    };
  }

  async saveContent(content: HowToBuyContent): Promise<HowToBuySection> {
    const current = (await this.find()) ?? DEFAULT_HOW_TO_BUY;
    return this.write({ ...content, imageKey: current.imageKey });
  }

  async saveImage(imageKey: string | null): Promise<HowToBuySection> {
    const { title, text, cta, items } = (await this.find()) ?? DEFAULT_HOW_TO_BUY;
    return this.write({ title, text, cta, items, imageKey });
  }

  private async write(stored: StoredHowToBuy): Promise<HowToBuySection> {
    const content = {
      title: stored.title,
      text: stored.text,
      cta: { label: stored.cta.label, href: stored.cta.href },
      items: stored.items.map((item) => ({ title: item.title, text: item.text })),
      imageKey: stored.imageKey,
    };
    const updatedAt = new Date();
    await this.db
      .insert(siteSections)
      .values({ key: HOW_TO_BUY_SECTION_KEY, content, updatedAt })
      .onConflictDoUpdate({ target: siteSections.key, set: { content, updatedAt } });
    return { ...content, updatedAt };
  }
}

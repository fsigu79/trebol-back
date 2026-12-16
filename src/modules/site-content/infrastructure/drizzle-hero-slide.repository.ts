import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { asc, count, eq, sql } from 'drizzle-orm';
import type { Database } from '../../../shared/infrastructure/database/database.js';
import { heroSlides } from '../../../shared/infrastructure/database/schema.js';
import type { HeroSlide, HeroSlideContent } from '../domain/hero-slide.js';
import type {
  HeroSlideChanges,
  HeroSlideRepository,
} from '../domain/hero-slide.repository.js';

type Row = typeof heroSlides.$inferSelect;

@Injectable()
export class DrizzleHeroSlideRepository implements HeroSlideRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async list(): Promise<HeroSlide[]> {
    const rows = await this.db
      .select()
      .from(heroSlides)
      .orderBy(asc(heroSlides.position), asc(heroSlides.createdAt));
    return rows.map(toSlide);
  }

  async findById(id: string): Promise<HeroSlide | null> {
    const [row] = await this.db
      .select()
      .from(heroSlides)
      .where(eq(heroSlides.id, id));
    return row ? toSlide(row) : null;
  }

  async count(): Promise<number> {
    const [{ total }] = await this.db
      .select({ total: count() })
      .from(heroSlides);
    return total;
  }

  async create(content: HeroSlideContent): Promise<HeroSlide> {
    const [row] = await this.db
      .insert(heroSlides)
      .values({
        title: content.title,
        text: content.text,
        isActive: content.isActive,
        primaryCtaLabel: content.primaryCta.label,
        primaryCtaHref: content.primaryCta.href,
        secondaryCtaLabel: content.secondaryCta.label,
        secondaryCtaHref: content.secondaryCta.href,
        // at the end of the carousel, in the same statement
        position: sql`(select coalesce(max(${heroSlides.position}) + 1, 0) from ${heroSlides})`,
      })
      .returning();
    return toSlide(row);
  }

  async update(id: string, changes: HeroSlideChanges): Promise<HeroSlide | null> {
    const [row] = await this.db
      .update(heroSlides)
      .set({ ...toColumns(changes), updatedAt: new Date() })
      .where(eq(heroSlides.id, id))
      .returning();
    return row ? toSlide(row) : null;
  }

  async delete(id: string): Promise<HeroSlide | null> {
    const [row] = await this.db
      .delete(heroSlides)
      .where(eq(heroSlides.id, id))
      .returning();
    return row ? toSlide(row) : null;
  }

  async reorder(orderedIds: string[]): Promise<HeroSlide[]> {
    await this.db.transaction(async (tx) => {
      for (const [position, id] of orderedIds.entries()) {
        await tx.update(heroSlides).set({ position }).where(eq(heroSlides.id, id));
      }
    });
    return this.list();
  }
}

/** Only the columns present in `changes` (a partial update doesn't overwrite the rest). */
function toColumns(changes: HeroSlideChanges): Partial<Row> {
  const columns: Partial<Row> = {};
  if (changes.title !== undefined) columns.title = changes.title;
  if (changes.text !== undefined) columns.text = changes.text;
  if (changes.isActive !== undefined) columns.isActive = changes.isActive;
  if (changes.imageKey !== undefined) columns.imageKey = changes.imageKey;
  if (changes.primaryCta) {
    columns.primaryCtaLabel = changes.primaryCta.label;
    columns.primaryCtaHref = changes.primaryCta.href;
  }
  if (changes.secondaryCta) {
    columns.secondaryCtaLabel = changes.secondaryCta.label;
    columns.secondaryCtaHref = changes.secondaryCta.href;
  }
  return columns;
}

function toSlide(row: Row): HeroSlide {
  return {
    id: row.id,
    position: row.position,
    isActive: row.isActive,
    title: row.title,
    text: row.text,
    primaryCta: { label: row.primaryCtaLabel, href: row.primaryCtaHref },
    secondaryCta: { label: row.secondaryCtaLabel, href: row.secondaryCtaHref },
    imageKey: row.imageKey,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

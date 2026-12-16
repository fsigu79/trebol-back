import type { HeroSlide, HeroSlideContent } from './hero-slide.js';

export type HeroSlideChanges = Partial<
  HeroSlideContent & { imageKey: string | null }
>;

/** Persistence port for the hero slides. */
export interface HeroSlideRepository {
  /** All of them, sorted by `position`. */
  list(): Promise<HeroSlide[]>;
  findById(id: string): Promise<HeroSlide | null>;
  count(): Promise<number>;
  /** Adds it at the end of the carousel, without an image. */
  create(content: HeroSlideContent): Promise<HeroSlide>;
  /** null if it doesn't exist. */
  update(id: string, changes: HeroSlideChanges): Promise<HeroSlide | null>;
  /** Returns the deleted slide (to clean up its image) or null if it didn't exist. */
  delete(id: string): Promise<HeroSlide | null>;
  /** `orderedIds[i]` ends up at position i. Returns the sorted list. */
  reorder(orderedIds: string[]): Promise<HeroSlide[]>;
}

export const HERO_SLIDE_REPOSITORY = Symbol('HERO_SLIDE_REPOSITORY');

import type { HeroSlide, HeroSlideContent } from './hero-slide.js';

export type HeroSlideChanges = Partial<
  HeroSlideContent & { imageKey: string | null }
>;

/** Puerto de persistencia de los slides del hero. */
export interface HeroSlideRepository {
  /** Todos, ordenados por `position`. */
  list(): Promise<HeroSlide[]>;
  findById(id: string): Promise<HeroSlide | null>;
  count(): Promise<number>;
  /** Lo agrega al final del carrusel, sin imagen. */
  create(content: HeroSlideContent): Promise<HeroSlide>;
  /** null si no existe. */
  update(id: string, changes: HeroSlideChanges): Promise<HeroSlide | null>;
  /** Devuelve el slide borrado (para limpiar su imagen) o null si no existía. */
  delete(id: string): Promise<HeroSlide | null>;
  /** `orderedIds[i]` queda en la posición i. Devuelve la lista ya ordenada. */
  reorder(orderedIds: string[]): Promise<HeroSlide[]>;
}

export const HERO_SLIDE_REPOSITORY = Symbol('HERO_SLIDE_REPOSITORY');

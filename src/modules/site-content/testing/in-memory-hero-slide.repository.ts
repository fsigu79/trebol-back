import { randomUUID } from 'node:crypto';
import type { HeroSlide, HeroSlideContent } from '../domain/hero-slide.js';
import type {
  HeroSlideChanges,
  HeroSlideRepository,
} from '../domain/hero-slide.repository.js';

/** Para pruebas (unitarias y e2e): mismo contrato que el repositorio Drizzle. */
export class InMemoryHeroSlideRepository implements HeroSlideRepository {
  readonly slides = new Map<string, HeroSlide>();
  failNextUpdate = false;

  async list() {
    return [...this.slides.values()].sort((a, b) => a.position - b.position);
  }

  async findById(id: string) {
    return this.slides.get(id) ?? null;
  }

  async count() {
    return this.slides.size;
  }

  async create(content: HeroSlideContent) {
    const positions = [...this.slides.values()].map((s) => s.position);
    const now = new Date();
    const slide: HeroSlide = {
      ...content,
      id: randomUUID(),
      position: positions.length ? Math.max(...positions) + 1 : 0,
      imageKey: null,
      createdAt: now,
      updatedAt: now,
    };
    this.slides.set(slide.id, slide);
    return slide;
  }

  async update(id: string, changes: HeroSlideChanges) {
    if (this.failNextUpdate) {
      this.failNextUpdate = false;
      throw new Error('db caída');
    }
    const current = this.slides.get(id);
    if (!current) return null;
    const updated = { ...current, ...changes, updatedAt: new Date() };
    this.slides.set(id, updated);
    return updated;
  }

  async delete(id: string) {
    const current = this.slides.get(id) ?? null;
    this.slides.delete(id);
    return current;
  }

  async reorder(orderedIds: string[]) {
    orderedIds.forEach((id, position) => {
      const slide = this.slides.get(id);
      if (slide) this.slides.set(id, { ...slide, position });
    });
    return this.list();
  }
}

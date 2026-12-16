import {
  DEFAULT_ORIGIN,
  type OriginContent,
  type OriginSection,
} from '../domain/origin-section.js';
import type { OriginSectionRepository } from '../domain/origin-section.repository.js';

/** For tests (unit and e2e): same contract as the Drizzle repository. */
export class InMemoryOriginSectionRepository implements OriginSectionRepository {
  stored: OriginSection | null = null;

  async find() {
    return this.stored;
  }

  async saveContent(content: OriginContent) {
    this.stored = { ...content, imageKey: this.stored?.imageKey ?? null, updatedAt: new Date() };
    return this.stored;
  }

  async saveImage(imageKey: string | null) {
    this.stored = { ...(this.stored ?? DEFAULT_ORIGIN), imageKey, updatedAt: new Date() };
    return this.stored;
  }
}

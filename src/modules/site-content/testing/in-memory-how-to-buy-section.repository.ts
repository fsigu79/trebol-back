import {
  DEFAULT_HOW_TO_BUY,
  type HowToBuyContent,
  type HowToBuySection,
} from '../domain/how-to-buy-section.js';
import type { HowToBuySectionRepository } from '../domain/how-to-buy-section.repository.js';

/** For tests (unit and e2e): same contract as the Drizzle repository. */
export class InMemoryHowToBuySectionRepository implements HowToBuySectionRepository {
  stored: HowToBuySection | null = null;

  async find() {
    return this.stored;
  }

  async saveContent(content: HowToBuyContent) {
    this.stored = { ...content, imageKey: this.stored?.imageKey ?? null, updatedAt: new Date() };
    return this.stored;
  }

  async saveImage(imageKey: string | null) {
    this.stored = { ...(this.stored ?? DEFAULT_HOW_TO_BUY), imageKey, updatedAt: new Date() };
    return this.stored;
  }
}

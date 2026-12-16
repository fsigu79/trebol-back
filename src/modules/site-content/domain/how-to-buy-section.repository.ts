import type {
  HowToBuyContent,
  HowToBuySection,
} from './how-to-buy-section.js';

/** Persistence port for the "How to buy" section. */
export interface HowToBuySectionRepository {
  /** null if it was never edited. */
  find(): Promise<HowToBuySection | null>;
  /** Saves the content and keeps the current image. */
  saveContent(content: HowToBuyContent): Promise<HowToBuySection>;
  /** Changes the image (null = remove it) and keeps the content; if never edited, starts from the default. */
  saveImage(imageKey: string | null): Promise<HowToBuySection>;
}

export const HOW_TO_BUY_SECTION_REPOSITORY = Symbol('HOW_TO_BUY_SECTION_REPOSITORY');

import type { OriginContent, OriginSection } from './origin-section.js';

/** Persistence port for the "Our Origin" section. */
export interface OriginSectionRepository {
  /** null if it was never edited. */
  find(): Promise<OriginSection | null>;
  /** Saves the content and keeps the current image. */
  saveContent(content: OriginContent): Promise<OriginSection>;
  /** Changes the image (null = remove it) and keeps the content; if never edited, starts from the default. */
  saveImage(imageKey: string | null): Promise<OriginSection>;
}

export const ORIGIN_SECTION_REPOSITORY = Symbol('ORIGIN_SECTION_REPOSITORY');

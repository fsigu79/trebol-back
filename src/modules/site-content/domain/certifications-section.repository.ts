import type {
  CertificationsContent,
  CertificationsSection,
} from './certifications-section.js';

/** Persistence port for the certifications section. */
export interface CertificationsSectionRepository {
  /** null if it was never edited. */
  find(): Promise<CertificationsSection | null>;
  /** Saves the content and keeps the current image. */
  saveContent(content: CertificationsContent): Promise<CertificationsSection>;
  /** Changes the image (null = remove it) and keeps the content; if never edited, starts from the default. */
  saveImage(imageKey: string | null): Promise<CertificationsSection>;
}

export const CERTIFICATIONS_SECTION_REPOSITORY = Symbol('CERTIFICATIONS_SECTION_REPOSITORY');

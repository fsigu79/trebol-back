import {
  DEFAULT_CERTIFICATIONS,
  type CertificationsContent,
  type CertificationsSection,
} from '../domain/certifications-section.js';
import type { CertificationsSectionRepository } from '../domain/certifications-section.repository.js';

/** Para pruebas (unitarias y e2e): mismo contrato que el repositorio Drizzle. */
export class InMemoryCertificationsSectionRepository implements CertificationsSectionRepository {
  stored: CertificationsSection | null = null;

  async find() {
    return this.stored;
  }

  async saveContent(content: CertificationsContent) {
    this.stored = { ...content, imageKey: this.stored?.imageKey ?? null, updatedAt: new Date() };
    return this.stored;
  }

  async saveImage(imageKey: string | null) {
    this.stored = { ...(this.stored ?? DEFAULT_CERTIFICATIONS), imageKey, updatedAt: new Date() };
    return this.stored;
  }
}

import type {
  CertificationsContent,
  CertificationsSection,
} from './certifications-section.js';

/** Puerto de persistencia de la sección de certificaciones. */
export interface CertificationsSectionRepository {
  /** null si nunca se editó. */
  find(): Promise<CertificationsSection | null>;
  /** Guarda el contenido y conserva la imagen actual. */
  saveContent(content: CertificationsContent): Promise<CertificationsSection>;
  /** Cambia la imagen (null = quitarla) y conserva el contenido; si nunca se editó, parte del por defecto. */
  saveImage(imageKey: string | null): Promise<CertificationsSection>;
}

export const CERTIFICATIONS_SECTION_REPOSITORY = Symbol('CERTIFICATIONS_SECTION_REPOSITORY');

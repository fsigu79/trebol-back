import type { OriginContent, OriginSection } from './origin-section.js';

/** Puerto de persistencia de la sección "Our Origin". */
export interface OriginSectionRepository {
  /** null si nunca se editó. */
  find(): Promise<OriginSection | null>;
  /** Guarda el contenido y conserva la imagen actual. */
  saveContent(content: OriginContent): Promise<OriginSection>;
  /** Cambia la imagen (null = quitarla) y conserva el contenido; si nunca se editó, parte del por defecto. */
  saveImage(imageKey: string | null): Promise<OriginSection>;
}

export const ORIGIN_SECTION_REPOSITORY = Symbol('ORIGIN_SECTION_REPOSITORY');

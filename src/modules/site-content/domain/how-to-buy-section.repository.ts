import type {
  HowToBuyContent,
  HowToBuySection,
} from './how-to-buy-section.js';

/** Puerto de persistencia de la sección "How to buy". */
export interface HowToBuySectionRepository {
  /** null si nunca se editó. */
  find(): Promise<HowToBuySection | null>;
  /** Guarda el contenido y conserva la imagen actual. */
  saveContent(content: HowToBuyContent): Promise<HowToBuySection>;
  /** Cambia la imagen (null = quitarla) y conserva el contenido; si nunca se editó, parte del por defecto. */
  saveImage(imageKey: string | null): Promise<HowToBuySection>;
}

export const HOW_TO_BUY_SECTION_REPOSITORY = Symbol('HOW_TO_BUY_SECTION_REPOSITORY');

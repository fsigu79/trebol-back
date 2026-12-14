import { BusinessRuleError } from '../../../shared/domain/domain.error.js';
import { assertSafeHref } from './safe-href.js';

/**
 * Documentos legales del sitio (/privacy-policy, /terms-of-use). Se editan desde el admin
 * en "Página web › Legal".
 *
 * El cuerpo de cada sección es texto con un formato mínimo, que el sitio convierte en HTML:
 * - una línea en blanco separa párrafos; un salto de línea simple es un salto dentro del párrafo;
 * - un bloque en el que todas las líneas empiezan con "- " es una lista con viñetas;
 * - `[texto](/ruta)` es un enlace (a una página del sitio, https://, mailto: o tel:).
 */
export const LEGAL_DOCUMENT_KINDS = ['privacy-policy', 'terms-of-use'] as const;
export type LegalDocumentKind = (typeof LEGAL_DOCUMENT_KINDS)[number];

export interface LegalSection {
  /** Sin número: el sitio numera las secciones en orden. */
  title: string;
  body: string;
}

export interface LegalDocumentContent {
  /** Título y subtítulo del banner. */
  title: string;
  subtitle: string;
  /** Texto tal cual se muestra tras "Last updated:" (p. ej. "December 14, 2026"). */
  lastUpdated: string;
  sections: LegalSection[];
}

export interface LegalDocument extends LegalDocumentContent {
  /** null = nunca se editó: es el contenido por defecto. */
  updatedAt: Date | null;
}

export const MAX_LEGAL_SECTIONS = 40;

export const LEGAL_LIMITS = {
  title: 80,
  subtitle: 200,
  lastUpdated: 60,
  sectionTitle: 120,
  sectionBody: 8000,
} as const;

export function legalSectionKey(kind: LegalDocumentKind): string {
  return `legal.${kind}`;
}

/** Enlaces `[texto](destino)` del cuerpo de una sección. */
const LINK = /\[([^\]\n]+)\]\(([^)\s]*)\)/g;

export function normalizeLegalContent(
  input: LegalDocumentContent,
): LegalDocumentContent {
  const title = input.title.trim();
  const subtitle = input.subtitle.trim();
  const lastUpdated = input.lastUpdated.trim();
  if (!title) throw new BusinessRuleError('El título es obligatorio');
  if (!lastUpdated)
    throw new BusinessRuleError('La fecha de actualización es obligatoria');
  if (input.sections.length === 0)
    throw new BusinessRuleError('Agrega al menos una sección');
  if (input.sections.length > MAX_LEGAL_SECTIONS) {
    throw new BusinessRuleError(
      `El documento admite hasta ${MAX_LEGAL_SECTIONS} secciones`,
    );
  }
  const sections = input.sections.map((section, i) => {
    const sectionTitle = section.title.trim();
    // Sin espacios al final de cada línea ni más de una línea en blanco seguida.
    const body = section.body
      .replace(/\r\n?/g, '\n')
      .split('\n')
      .map((line) => line.trimEnd())
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    if (!sectionTitle || !body) {
      throw new BusinessRuleError(
        `La sección ${i + 1} necesita título y texto`,
      );
    }
    for (const [, , href] of body.matchAll(LINK)) {
      assertSafeHref(href, `Sección ${i + 1}`);
    }
    return { title: sectionTitle, body };
  });
  return { title, subtitle, lastUpdated, sections };
}

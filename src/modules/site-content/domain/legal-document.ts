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
  /**
   * Fecha de la última actualización, 'YYYY-MM-DD' (el sitio la muestra en inglés tras
   * "Last updated:"). null: todavía no se indicó (contenido por defecto).
   */
  lastUpdated: string | null;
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
  sectionTitle: 120,
  sectionBody: 8000,
} as const;

export function legalSectionKey(kind: LegalDocumentKind): string {
  return `legal.${kind}`;
}

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTHS = [
  'january', 'february', 'march', 'april', 'may', 'june',
  'july', 'august', 'september', 'october', 'november', 'december',
];
/** Fecha más antigua que se acepta como "última actualización". */
export const MIN_LEGAL_DATE = '2000-01-01';

/** True si es una fecha real en formato 'YYYY-MM-DD' (rechaza, p. ej., 2026-02-30). */
export function isIsoDate(value: string): boolean {
  const match = ISO_DATE.exec(value);
  if (!match) return false;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/** 'YYYY-MM-DD' de una fecha (UTC). */
export function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/**
 * Fecha guardada antes de usar 'YYYY-MM-DD': "December 14, 2026" → '2026-12-14'.
 * Un texto que no es una fecha (como el marcador "[date]") → null.
 */
export function parseStoredLegalDate(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  if (isIsoDate(text)) return text;
  const match = /^([A-Za-z]+)\s+(\d{1,2}),\s*(\d{4})$/.exec(text);
  if (!match) return null;
  const month = MONTHS.indexOf(match[1].toLowerCase());
  if (month < 0) return null;
  const iso = `${match[3]}-${String(month + 1).padStart(2, '0')}-${match[2].padStart(2, '0')}`;
  return isIsoDate(iso) ? iso : null;
}

/** Enlaces `[texto](destino)` del cuerpo de una sección. */
const LINK = /\[([^\]\n]+)\]\(([^)\s]*)\)/g;

/**
 * Valida y limpia el documento. La fecha es obligatoria, real, desde 2000 y no posterior a
 * mañana (`now` + 1 día: margen para la diferencia de zona horaria con quien edita).
 */
export function normalizeLegalContent(
  input: LegalDocumentContent,
  now: Date = new Date(),
): LegalDocumentContent {
  const title = input.title.trim();
  const subtitle = input.subtitle.trim();
  const lastUpdated = input.lastUpdated?.trim() ?? '';
  if (!title) throw new BusinessRuleError('El título es obligatorio');
  if (!lastUpdated)
    throw new BusinessRuleError('La fecha de actualización es obligatoria');
  if (!isIsoDate(lastUpdated))
    throw new BusinessRuleError('La fecha de actualización no es válida (AAAA-MM-DD)');
  const latest = toIsoDate(new Date(now.getTime() + 24 * 3600 * 1000));
  if (lastUpdated < MIN_LEGAL_DATE || lastUpdated > latest)
    throw new BusinessRuleError(
      'La fecha de actualización debe estar entre el año 2000 y hoy',
    );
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

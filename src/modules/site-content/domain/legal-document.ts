import { BusinessRuleError } from '../../../shared/domain/domain.error.js';
import { assertSafeHref } from './safe-href.js';

/**
 * The site's legal documents (/privacy-policy, /terms-of-use). Edited in the admin
 * under "Website › Legal".
 *
 * Each section body is text with minimal formatting, which the site turns into HTML:
 * - a blank line separates paragraphs; a single line break is a break within the paragraph;
 * - a block where every line starts with "- " is a bulleted list;
 * - `[text](/path)` is a link (to a site page, https://, mailto: or tel:).
 */
export const LEGAL_DOCUMENT_KINDS = ['privacy-policy', 'terms-of-use'] as const;
export type LegalDocumentKind = (typeof LEGAL_DOCUMENT_KINDS)[number];

export interface LegalSection {
  /** No number: the site numbers the sections in order. */
  title: string;
  body: string;
}

export interface LegalDocumentContent {
  /** Banner title and subtitle. */
  title: string;
  subtitle: string;
  /**
   * Last updated date, 'YYYY-MM-DD' (the site shows it after
   * "Last updated:"). null: not set yet (default content).
   */
  lastUpdated: string | null;
  sections: LegalSection[];
}

export interface LegalDocument extends LegalDocumentContent {
  /** null = never edited: it's the default content. */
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
/** Oldest date accepted as "last updated". */
export const MIN_LEGAL_DATE = '2000-01-01';

/** True if it is a real date in 'YYYY-MM-DD' format (rejects, e.g., 2026-02-30). */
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

/** 'YYYY-MM-DD' of a date (UTC). */
export function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/**
 * Date stored before 'YYYY-MM-DD' was used: "December 14, 2026" → '2026-12-14'.
 * Text that is not a date (like the "[date]" placeholder) → null.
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

/** `[text](target)` links in a section body. */
const LINK = /\[([^\]\n]+)\]\(([^)\s]*)\)/g;

/**
 * Validates and cleans the document. The date is required, real, from 2000 and no later than
 * tomorrow (`now` + 1 day: margin for the editor's time zone difference).
 */
export function normalizeLegalContent(
  input: LegalDocumentContent,
  now: Date = new Date(),
): LegalDocumentContent {
  const title = input.title.trim();
  const subtitle = input.subtitle.trim();
  const lastUpdated = input.lastUpdated?.trim() ?? '';
  if (!title) throw new BusinessRuleError('Title is required');
  if (!lastUpdated)
    throw new BusinessRuleError('Last updated date is required');
  if (!isIsoDate(lastUpdated))
    throw new BusinessRuleError('Last updated date is not valid (YYYY-MM-DD)');
  const latest = toIsoDate(new Date(now.getTime() + 24 * 3600 * 1000));
  if (lastUpdated < MIN_LEGAL_DATE || lastUpdated > latest)
    throw new BusinessRuleError(
      'Last updated date must be between the year 2000 and today',
    );
  if (input.sections.length === 0)
    throw new BusinessRuleError('Add at least one section');
  if (input.sections.length > MAX_LEGAL_SECTIONS) {
    throw new BusinessRuleError(
      `The document allows up to ${MAX_LEGAL_SECTIONS} sections`,
    );
  }
  const sections = input.sections.map((section, i) => {
    const sectionTitle = section.title.trim();
    // No trailing spaces on each line and no more than one blank line in a row.
    const body = section.body
      .replace(/\r\n?/g, '\n')
      .split('\n')
      .map((line) => line.trimEnd())
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    if (!sectionTitle || !body) {
      throw new BusinessRuleError(
        `Section ${i + 1} needs a title and text`,
      );
    }
    for (const [, , href] of body.matchAll(LINK)) {
      assertSafeHref(href, `Section ${i + 1}`);
    }
    return { title: sectionTitle, body };
  });
  return { title, subtitle, lastUpdated, sections };
}

import { BusinessRuleError, ConflictError } from '../../../shared/domain/domain.error.js';

/** What colors, stem lengths and box types have in common. */
export interface ProductOption {
  id: string;
  /**
   * Inactive: the admin doesn't offer it when configuring products.
   * Products that already have it keep it.
   */
  isActive: boolean;
  /** How many distinct products use it. */
  productCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export const MAX_OPTION_NAME = 40;
export const MAX_OPTION_DETAIL = 60;

/** Removes extra spaces; checks it isn't empty or over the max length. */
export function normalizeRequiredText(input: string, field: string, max: number): string {
  const text = input.trim().replace(/\s+/g, ' ');
  if (!text) throw new BusinessRuleError(`${field} is required`);
  if (text.length > max) throw new BusinessRuleError(`${field} allows up to ${max} characters`);
  return text;
}

/** Same, but empty or missing means null. */
export function normalizeOptionalText(
  input: string | null | undefined,
  field: string,
  max: number,
): string | null {
  const text = (input ?? '').trim().replace(/\s+/g, ' ');
  if (!text) return null;
  if (text.length > max) throw new BusinessRuleError(`${field} allows up to ${max} characters`);
  return text;
}

/** "One product uses this color…" / "3 products use this color…". Without `count`: "A product uses…". */
export function optionInUse(count: number | undefined, what: string): ConflictError {
  const who =
    count === undefined ? 'A product uses' : count === 1 ? 'One product uses' : `${count} products use`;
  return new ConflictError(`${who} ${what}. Unassign it before deleting it.`);
}

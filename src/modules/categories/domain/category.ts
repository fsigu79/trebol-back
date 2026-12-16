import { BusinessRuleError, ConflictError } from '../../../shared/domain/domain.error.js';

/** Product category (e.g. "Roses", "Mix boxes"). A product has one or none. */
export interface Category {
  id: string;
  name: string;
  /**
   * Inactive: not offered when assigning categories and the site doesn't show its name.
   * Products that already have it keep it.
   */
  isActive: boolean;
  /** How many products use it. */
  productCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export const MAX_CATEGORY_NAME = 60;

/** Removes extra spaces and validates the length. */
export function normalizeCategoryName(input: string): string {
  const name = input.trim().replace(/\s+/g, ' ');
  if (!name) throw new BusinessRuleError('Name is required');
  if (name.length > MAX_CATEGORY_NAME) {
    throw new BusinessRuleError(`Name allows up to ${MAX_CATEGORY_NAME} characters`);
  }
  return name;
}

/** Deleting it would leave products pointing at nothing: their category has to change first. */
export function assertCanDeleteCategory(category: Category): void {
  if (category.productCount > 0) throw categoryInUse(category.productCount);
}

export function categoryInUse(count?: number): ConflictError {
  const who =
    count === undefined ? 'A product' : count === 1 ? 'One product' : `${count} products`;
  return new ConflictError(
    `${who} use${count && count > 1 ? '' : 's'} this category. Change their category before deleting it.`,
  );
}

export const duplicateCategory = () =>
  new ConflictError('A category with that name already exists');

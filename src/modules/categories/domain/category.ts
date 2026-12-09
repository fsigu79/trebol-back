import { BusinessRuleError, ConflictError } from '../../../shared/domain/domain.error.js';

/** Categoría de productos (p. ej. "Rosas", "Mix boxes"). Un producto tiene una o ninguna. */
export interface Category {
  id: string;
  name: string;
  /**
   * Desactivada: no se ofrece al asignar categorías y el sitio no muestra su nombre.
   * Los productos que ya la tienen la conservan.
   */
  isActive: boolean;
  /** Cuántos productos la usan. */
  productCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export const MAX_CATEGORY_NAME = 60;

/** Quita espacios sobrantes y valida el largo. */
export function normalizeCategoryName(input: string): string {
  const name = input.trim().replace(/\s+/g, ' ');
  if (!name) throw new BusinessRuleError('El nombre es obligatorio');
  if (name.length > MAX_CATEGORY_NAME) {
    throw new BusinessRuleError(`El nombre admite hasta ${MAX_CATEGORY_NAME} caracteres`);
  }
  return name;
}

/** Borrarla dejaría productos apuntando a nada: primero hay que cambiarles la categoría. */
export function assertCanDeleteCategory(category: Category): void {
  if (category.productCount > 0) throw categoryInUse(category.productCount);
}

export function categoryInUse(count?: number): ConflictError {
  const who =
    count === undefined ? 'Algún producto' : count === 1 ? 'Un producto' : `${count} productos`;
  return new ConflictError(
    `${who} usa${count && count > 1 ? 'n' : ''} esta categoría. Cámbiales la categoría antes de borrarla.`,
  );
}

export const duplicateCategory = () =>
  new ConflictError('Ya existe una categoría con ese nombre');

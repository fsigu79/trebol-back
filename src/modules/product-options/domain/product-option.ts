import { BusinessRuleError, ConflictError } from '../../../shared/domain/domain.error.js';

/** Lo común a colores, largos de tallo y tipos de caja. */
export interface ProductOption {
  id: string;
  /**
   * Desactivada: el admin no la ofrece al configurar productos.
   * Los productos que ya la tienen la conservan.
   */
  isActive: boolean;
  /** Cuántos productos distintos la usan. */
  productCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export const MAX_OPTION_NAME = 40;
export const MAX_OPTION_DETAIL = 60;

/** Quita espacios sobrantes; valida que no quede vacío ni pase del largo. */
export function normalizeRequiredText(input: string, field: string, max: number): string {
  const text = input.trim().replace(/\s+/g, ' ');
  if (!text) throw new BusinessRuleError(`${field} es obligatorio`);
  if (text.length > max) throw new BusinessRuleError(`${field} admite hasta ${max} caracteres`);
  return text;
}

/** Igual, pero vacío o ausente equivale a null. */
export function normalizeOptionalText(
  input: string | null | undefined,
  field: string,
  max: number,
): string | null {
  const text = (input ?? '').trim().replace(/\s+/g, ' ');
  if (!text) return null;
  if (text.length > max) throw new BusinessRuleError(`${field} admite hasta ${max} caracteres`);
  return text;
}

/** "Un producto usa este color…" / "3 productos usan este color…". Sin `count`: "Algún producto usa…". */
export function optionInUse(count: number | undefined, what: string): ConflictError {
  const who =
    count === undefined ? 'Algún producto usa' : count === 1 ? 'Un producto usa' : `${count} productos usan`;
  return new ConflictError(`${who} ${what}. Quítaselo antes de borrarlo.`);
}

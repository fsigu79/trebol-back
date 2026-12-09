import { ConflictError } from '../../../shared/domain/domain.error.js';
import {
  MAX_OPTION_DETAIL,
  MAX_OPTION_NAME,
  normalizeOptionalText,
  normalizeRequiredText,
  optionInUse,
  type ProductOption,
} from './product-option.js';

/** Tipo de caja (p. ej. "EB 90CM", detalle "Eight box"). */
export interface BoxTypeInput {
  name: string;
  /** Aclaración opcional; vacío equivale a null. */
  detail: string | null;
}

export interface BoxType extends ProductOption, BoxTypeInput {}

export function normalizeBoxType(input: { name: string; detail?: string | null }): BoxTypeInput {
  return {
    name: normalizeRequiredText(input.name, 'El nombre', MAX_OPTION_NAME),
    detail: normalizeOptionalText(input.detail, 'El detalle', MAX_OPTION_DETAIL),
  };
}

export const boxTypeInUse = (count?: number) => optionInUse(count, 'este tipo de caja');
export const duplicateBoxType = () => new ConflictError('Ya existe un tipo de caja con ese nombre');

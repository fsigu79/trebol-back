import { ConflictError } from '../../../shared/domain/domain.error.js';
import {
  MAX_OPTION_DETAIL,
  MAX_OPTION_NAME,
  normalizeOptionalText,
  normalizeRequiredText,
  optionInUse,
  type ProductOption,
} from './product-option.js';

/** Largo de tallo. `label` es texto libre a propósito: "40 CM", "50-60 CM", "70CM". */
export interface StemLengthInput {
  label: string;
  /** Aclaración opcional (p. ej. "16 inches"); vacío equivale a null. */
  detail: string | null;
}

export interface StemLength extends ProductOption, StemLengthInput {}

export function normalizeStemLength(input: {
  label: string;
  detail?: string | null;
}): StemLengthInput {
  return {
    label: normalizeRequiredText(input.label, 'La medida', MAX_OPTION_NAME),
    detail: normalizeOptionalText(input.detail, 'El detalle', MAX_OPTION_DETAIL),
  };
}

export const stemLengthInUse = (count?: number) => optionInUse(count, 'este largo de tallo');
export const duplicateStemLength = () =>
  new ConflictError('Ya existe un largo de tallo con esa medida');

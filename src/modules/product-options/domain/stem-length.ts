import { ConflictError } from '../../../shared/domain/domain.error.js';
import {
  MAX_OPTION_DETAIL,
  MAX_OPTION_NAME,
  normalizeOptionalText,
  normalizeRequiredText,
  optionInUse,
  type ProductOption,
} from './product-option.js';

/** Stem length. `label` is free text on purpose: "40 CM", "50-60 CM", "70CM". */
export interface StemLengthInput {
  label: string;
  /** Optional clarification (e.g. "16 inches"); empty means null. */
  detail: string | null;
}

export interface StemLength extends ProductOption, StemLengthInput {}

export function normalizeStemLength(input: {
  label: string;
  detail?: string | null;
}): StemLengthInput {
  return {
    label: normalizeRequiredText(input.label, 'Length', MAX_OPTION_NAME),
    detail: normalizeOptionalText(input.detail, 'Detail', MAX_OPTION_DETAIL),
  };
}

export const stemLengthInUse = (count?: number) => optionInUse(count, 'this stem length');
export const duplicateStemLength = () =>
  new ConflictError('That stem length already exists');

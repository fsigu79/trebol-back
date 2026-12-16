import { ConflictError } from '../../../shared/domain/domain.error.js';
import {
  MAX_OPTION_DETAIL,
  MAX_OPTION_NAME,
  normalizeOptionalText,
  normalizeRequiredText,
  optionInUse,
  type ProductOption,
} from './product-option.js';

/** Box type (e.g. "EB 90CM", detail "Eight box"). */
export interface BoxTypeInput {
  name: string;
  /** Optional clarification; empty means null. */
  detail: string | null;
}

export interface BoxType extends ProductOption, BoxTypeInput {}

export function normalizeBoxType(input: { name: string; detail?: string | null }): BoxTypeInput {
  return {
    name: normalizeRequiredText(input.name, 'Name', MAX_OPTION_NAME),
    detail: normalizeOptionalText(input.detail, 'Detail', MAX_OPTION_DETAIL),
  };
}

export const boxTypeInUse = (count?: number) => optionInUse(count, 'this box type');
export const duplicateBoxType = () => new ConflictError('A box type with that name already exists');

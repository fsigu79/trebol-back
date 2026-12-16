import { BusinessRuleError, ConflictError } from '../../../shared/domain/domain.error.js';
import {
  MAX_OPTION_NAME,
  normalizeRequiredText,
  optionInUse,
  type ProductOption,
} from './product-option.js';

/** Color a product is offered in (e.g. "Red", #C8102E). */
export interface ColorInput {
  name: string;
  /** `#RRGGBB`, stored in uppercase. */
  hex: string;
}

export interface Color extends ProductOption, ColorInput {}

const HEX = /^#[0-9A-F]{6}$/;

export function normalizeColor(input: ColorInput): ColorInput {
  const hex = input.hex.trim().toUpperCase();
  if (!HEX.test(hex)) throw new BusinessRuleError('The color must use the #RRGGBB format');
  return { name: normalizeRequiredText(input.name, 'Name', MAX_OPTION_NAME), hex };
}

export const colorInUse = (count?: number) => optionInUse(count, 'this color');
export const duplicateColor = () => new ConflictError('A color with that name already exists');

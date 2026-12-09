import { BusinessRuleError, ConflictError } from '../../../shared/domain/domain.error.js';
import {
  MAX_OPTION_NAME,
  normalizeRequiredText,
  optionInUse,
  type ProductOption,
} from './product-option.js';

/** Color en que se ofrece un producto (p. ej. "Rojo", #C8102E). */
export interface ColorInput {
  name: string;
  /** `#RRGGBB`, guardado en mayúsculas. */
  hex: string;
}

export interface Color extends ProductOption, ColorInput {}

const HEX = /^#[0-9A-F]{6}$/;

export function normalizeColor(input: ColorInput): ColorInput {
  const hex = input.hex.trim().toUpperCase();
  if (!HEX.test(hex)) throw new BusinessRuleError('El color debe tener el formato #RRGGBB');
  return { name: normalizeRequiredText(input.name, 'El nombre', MAX_OPTION_NAME), hex };
}

export const colorInUse = (count?: number) => optionInUse(count, 'este color');
export const duplicateColor = () => new ConflictError('Ya existe un color con ese nombre');

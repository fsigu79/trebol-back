import { Inject, Injectable } from '@nestjs/common';
import { ConflictError, NotFoundError } from '../../../shared/domain/domain.error.js';
import { boxTypeInUse, normalizeBoxType, type BoxType, type BoxTypeInput } from '../domain/box-type.js';
import { colorInUse, normalizeColor, type Color, type ColorInput } from '../domain/color.js';
import type { ProductOption } from '../domain/product-option.js';
import {
  BOX_TYPE_REPOSITORY,
  COLOR_REPOSITORY,
  STEM_LENGTH_REPOSITORY,
  type BoxTypeRepository,
  type ColorRepository,
  type ProductOptionRepository,
  type StemLengthRepository,
} from '../domain/product-option.repository.js';
import {
  normalizeStemLength,
  stemLengthInUse,
  type StemLength,
  type StemLengthInput,
} from '../domain/stem-length.js';

export interface ColorView {
  id: string;
  name: string;
  hex: string;
  isActive: boolean;
  productCount: number;
  updatedAt: Date;
}

export interface StemLengthView {
  id: string;
  label: string;
  detail: string | null;
  isActive: boolean;
  productCount: number;
  updatedAt: Date;
}

export interface BoxTypeView {
  id: string;
  name: string;
  detail: string | null;
  isActive: boolean;
  productCount: number;
  updatedAt: Date;
}

/** What sets each catalog apart. */
interface OptionRules<T extends ProductOption, I, V> {
  normalize: (input: I) => I;
  /** Text the list is sorted by. */
  sortKey: (option: T) => string;
  /** "Natural" order of numbers within the text ("40 CM" < "100 CM"). */
  numericSort: boolean;
  toView: (option: T) => V;
  notFound: () => NotFoundError;
  inUse: (count: number) => ConflictError;
}

/** List, create, edit, activate and delete: the same for all three catalogs. */
abstract class ProductOptionUseCases<T extends ProductOption, I, V> {
  protected abstract readonly rules: OptionRules<T, I, V>;

  constructor(protected readonly repo: ProductOptionRepository<T, I>) {}

  async list(): Promise<V[]> {
    const { sortKey, numericSort } = this.rules;
    const options = { numeric: numericSort, sensitivity: 'base' } as const;
    return (await this.repo.list())
      .sort((a, b) => sortKey(a).localeCompare(sortKey(b), undefined, options))
      .map((o) => this.rules.toView(o));
  }

  async create(input: I): Promise<V> {
    return this.rules.toView(await this.repo.create(this.rules.normalize(input)));
  }

  async update(id: string, input: I): Promise<V> {
    const saved = await this.repo.update(id, this.rules.normalize(input));
    if (!saved) throw this.rules.notFound();
    return this.rules.toView(saved);
  }

  async setActive(id: string, isActive: boolean): Promise<V> {
    const saved = await this.repo.setActive(id, isActive);
    if (!saved) throw this.rules.notFound();
    return this.rules.toView(saved);
  }

  /** Not deleted while any product uses it: it has to be unassigned first. */
  async remove(id: string): Promise<void> {
    const option = await this.repo.findById(id);
    if (!option) throw this.rules.notFound();
    if (option.productCount > 0) throw this.rules.inUse(option.productCount);
    // If someone assigned it just now, the repository rejects it too (foreign key).
    if (!(await this.repo.delete(id))) throw this.rules.notFound();
  }
}

const base = (o: ProductOption) => ({
  isActive: o.isActive,
  productCount: o.productCount,
  updatedAt: o.updatedAt,
});

@Injectable()
export class ColorUseCases extends ProductOptionUseCases<Color, ColorInput, ColorView> {
  protected readonly rules: OptionRules<Color, ColorInput, ColorView> = {
    normalize: normalizeColor,
    sortKey: (c) => c.name,
    numericSort: false,
    toView: (c) => ({ id: c.id, name: c.name, hex: c.hex, ...base(c) }),
    notFound: () => new NotFoundError('The color does not exist or was already deleted'),
    inUse: colorInUse,
  };

  constructor(@Inject(COLOR_REPOSITORY) repo: ColorRepository) {
    super(repo);
  }
}

@Injectable()
export class StemLengthUseCases extends ProductOptionUseCases<
  StemLength,
  StemLengthInput,
  StemLengthView
> {
  protected readonly rules: OptionRules<StemLength, StemLengthInput, StemLengthView> = {
    normalize: normalizeStemLength,
    sortKey: (s) => s.label,
    numericSort: true,
    toView: (s) => ({ id: s.id, label: s.label, detail: s.detail, ...base(s) }),
    notFound: () => new NotFoundError('The stem length does not exist or was already deleted'),
    inUse: stemLengthInUse,
  };

  constructor(@Inject(STEM_LENGTH_REPOSITORY) repo: StemLengthRepository) {
    super(repo);
  }
}

@Injectable()
export class BoxTypeUseCases extends ProductOptionUseCases<BoxType, BoxTypeInput, BoxTypeView> {
  protected readonly rules: OptionRules<BoxType, BoxTypeInput, BoxTypeView> = {
    normalize: normalizeBoxType,
    sortKey: (b) => b.name,
    numericSort: false,
    toView: (b) => ({ id: b.id, name: b.name, detail: b.detail, ...base(b) }),
    notFound: () => new NotFoundError('The box type does not exist or was already deleted'),
    inUse: boxTypeInUse,
  };

  constructor(@Inject(BOX_TYPE_REPOSITORY) repo: BoxTypeRepository) {
    super(repo);
  }
}

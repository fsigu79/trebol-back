import { randomUUID } from 'node:crypto';
import type { ConflictError } from '../../../shared/domain/domain.error.js';
import { boxTypeInUse, duplicateBoxType, type BoxType, type BoxTypeInput } from '../domain/box-type.js';
import { colorInUse, duplicateColor, type Color, type ColorInput } from '../domain/color.js';
import type { ProductOption } from '../domain/product-option.js';
import type { ProductOptionRepository } from '../domain/product-option.repository.js';
import {
  duplicateStemLength,
  stemLengthInUse,
  type StemLength,
  type StemLengthInput,
} from '../domain/stem-length.js';

type Stored<T> = Omit<T, 'productCount'>;

interface Rules<I> {
  /** Lo que no se puede repetir (sin distinguir mayúsculas). */
  uniqueKey(input: I): string;
  duplicate(): ConflictError;
  inUse(count?: number): ConflictError;
}

/**
 * Para pruebas: mismo contrato que el repositorio Drizzle. Cuántos productos usan cada opción
 * sale de `usageOf` (p. ej. conectado al repositorio de productos en memoria) o, si no, de `usage`.
 */
export class InMemoryProductOptionRepository<T extends ProductOption, I extends object>
  implements ProductOptionRepository<T, I>
{
  readonly records = new Map<string, Stored<T>>();
  readonly usage = new Map<string, number>();

  constructor(
    private readonly rules: Rules<I>,
    private readonly usageOf?: (id: string) => number,
  ) {}

  private view(o: Stored<T>): T {
    const productCount = this.usageOf ? this.usageOf(o.id) : (this.usage.get(o.id) ?? 0);
    return { ...o, productCount } as T;
  }

  private assertUnique(input: I, exceptId?: string) {
    const key = this.rules.uniqueKey(input).toLowerCase();
    const taken = [...this.records.values()].some(
      (o) => o.id !== exceptId && this.rules.uniqueKey(o as unknown as I).toLowerCase() === key,
    );
    if (taken) throw this.rules.duplicate();
  }

  async list() {
    return [...this.records.values()].map((o) => this.view(o));
  }

  async findById(id: string) {
    const o = this.records.get(id);
    return o ? this.view(o) : null;
  }

  async create(input: I) {
    this.assertUnique(input);
    const now = new Date();
    const record = { ...input, id: randomUUID(), isActive: true, createdAt: now, updatedAt: now };
    this.records.set(record.id, record as unknown as Stored<T>);
    return this.view(record as unknown as Stored<T>);
  }

  async update(id: string, input: I) {
    const current = this.records.get(id);
    if (!current) return null;
    this.assertUnique(input, id);
    const updated = { ...current, ...input, updatedAt: new Date() };
    this.records.set(id, updated);
    return this.view(updated);
  }

  async setActive(id: string, isActive: boolean) {
    const current = this.records.get(id);
    if (!current) return null;
    const updated = { ...current, isActive, updatedAt: new Date() };
    this.records.set(id, updated);
    return this.view(updated);
  }

  async delete(id: string) {
    const current = this.records.get(id);
    if (current && this.view(current).productCount > 0) throw this.rules.inUse();
    return this.records.delete(id);
  }
}

export const inMemoryColorRepository = (usageOf?: (id: string) => number) =>
  new InMemoryProductOptionRepository<Color, ColorInput>(
    { uniqueKey: (c) => c.name, duplicate: duplicateColor, inUse: colorInUse },
    usageOf,
  );

export const inMemoryStemLengthRepository = (usageOf?: (id: string) => number) =>
  new InMemoryProductOptionRepository<StemLength, StemLengthInput>(
    { uniqueKey: (s) => s.label, duplicate: duplicateStemLength, inUse: stemLengthInUse },
    usageOf,
  );

export const inMemoryBoxTypeRepository = (usageOf?: (id: string) => number) =>
  new InMemoryProductOptionRepository<BoxType, BoxTypeInput>(
    { uniqueKey: (b) => b.name, duplicate: duplicateBoxType, inUse: boxTypeInUse },
    usageOf,
  );

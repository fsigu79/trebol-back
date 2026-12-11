import { randomUUID } from 'node:crypto';
import {
  slugTaken,
  unknownBoxType,
  unknownCategory,
  unknownColor,
  unknownStemLength,
  type Product,
  type ProductBoxInput,
  type ProductContent,
  type ProductImage,
  type ProductOptions,
} from '../domain/product.js';
import type { ProductRepository } from '../domain/product.repository.js';

/** Lo que necesita saber de cada opción (compatible con los registros de los repos en memoria de opciones). */
interface ColorRecord {
  name: string;
  hex: string;
  isActive: boolean;
}
interface StemLengthRecord {
  label: string;
  detail: string | null;
  isActive: boolean;
}
interface BoxTypeRecord {
  name: string;
  detail: string | null;
  isActive: boolean;
}

/** Catálogos de opciones que "existen", como las claves foráneas de la base. */
export interface InMemoryOptionCatalogs {
  colors?: Map<string, ColorRecord>;
  stemLengths?: Map<string, StemLengthRecord>;
  boxTypes?: Map<string, BoxTypeRecord>;
}

/** Guarda los ids; la vista se arma al leer. */
type Stored = Omit<Product, 'colors' | 'stemLengths' | 'boxes'> & ProductOptions;

/** Para pruebas (unitarias y e2e): mismo contrato que el repositorio Drizzle. */
export class InMemoryProductRepository implements ProductRepository {
  readonly products = new Map<string, Stored>();
  /** Categorías que "existen" (id → nombre), como la clave foránea de la base. */
  readonly categoryNames = new Map<string, string>();
  /** Ids de categorías desactivadas. */
  readonly inactiveCategories = new Set<string>();
  /** Opciones que "existen". Pueden ser los `records` de los repositorios en memoria de opciones. */
  readonly colors: Map<string, ColorRecord>;
  readonly stemLengths: Map<string, StemLengthRecord>;
  readonly boxTypes: Map<string, BoxTypeRecord>;

  constructor(catalogs: InMemoryOptionCatalogs = {}) {
    this.colors = catalogs.colors ?? new Map();
    this.stemLengths = catalogs.stemLengths ?? new Map();
    this.boxTypes = catalogs.boxTypes ?? new Map();
  }

  /** Cuántos productos usan la opción (para conectar los repositorios de opciones en memoria). */
  usageOf(kind: 'color' | 'stemLength' | 'boxType', id: string): number {
    return [...this.products.values()].filter((p) =>
      kind === 'color'
        ? p.colorIds.includes(id)
        : kind === 'stemLength'
          ? p.stemLengthIds.includes(id)
          : p.boxes.some((b) => b.boxTypeId === id),
    ).length;
  }

  private categoryOf(categoryId: string | null | undefined) {
    if (!categoryId) return null;
    const name = this.categoryNames.get(categoryId);
    if (!name) throw unknownCategory();
    return { id: categoryId, name, isActive: !this.inactiveCategories.has(categoryId) };
  }

  private assertOptionsExist(options: Partial<ProductOptions>) {
    if (options.colorIds?.some((id) => !this.colors.has(id))) throw unknownColor();
    if (options.stemLengthIds?.some((id) => !this.stemLengths.has(id))) throw unknownStemLength();
    if (options.boxes?.some((b) => !this.boxTypes.has(b.boxTypeId))) throw unknownBoxType();
  }

  /** Arma la vista con los datos actuales de cada opción (nombre, activa…), como el JOIN de la base. */
  private resolve(stored: Stored): Product {
    const { colorIds, stemLengthIds, boxes, ...product } = stored;
    return {
      ...product,
      colors: colorIds.map((id) => {
        const { name, hex, isActive } = this.colors.get(id)!;
        return { id, name, hex, isActive };
      }),
      stemLengths: stemLengthIds.map((id) => {
        const { label, detail, isActive } = this.stemLengths.get(id)!;
        return { id, label, detail, isActive };
      }),
      boxes: boxes.map(({ boxTypeId, stemsPerBox }: ProductBoxInput) => {
        const { name, detail, isActive } = this.boxTypes.get(boxTypeId)!;
        return { boxTypeId, name, detail, isActive, stemsPerBox };
      }),
    };
  }

  async list() {
    return [...this.products.values()]
      .sort((a, b) => a.position - b.position)
      .map((p) => this.resolve(p));
  }

  async findById(id: string) {
    const p = this.products.get(id);
    return p ? this.resolve(p) : null;
  }

  async findByIds(ids: string[]) {
    return ids.flatMap((id) => {
      const p = this.products.get(id);
      return p ? [this.resolve(p)] : [];
    });
  }

  async findBySlug(slug: string) {
    const p = [...this.products.values()].find((product) => product.slug === slug);
    return p ? this.resolve(p) : null;
  }

  /** Como el índice único de la base. */
  private assertSlugFree(slug: string | undefined, ownId?: string) {
    if (slug === undefined) return;
    if ([...this.products.values()].some((p) => p.slug === slug && p.id !== ownId)) throw slugTaken();
  }

  async create(content: ProductContent, options: ProductOptions) {
    this.assertOptionsExist(options);
    this.assertSlugFree(content.slug);
    const positions = [...this.products.values()].map((p) => p.position);
    const now = new Date();
    const product: Stored = {
      ...content,
      ...structuredClone(options),
      category: this.categoryOf(content.categoryId),
      id: randomUUID(),
      position: positions.length ? Math.max(...positions) + 1 : 0,
      images: [],
      createdAt: now,
      updatedAt: now,
    };
    this.products.set(product.id, product);
    return this.resolve(product);
  }

  async update(id: string, changes: Partial<ProductContent>, options: Partial<ProductOptions> = {}) {
    const current = this.products.get(id);
    if (!current) return null;
    const category =
      'categoryId' in changes ? this.categoryOf(changes.categoryId) : current.category;
    this.assertOptionsExist(options);
    this.assertSlugFree(changes.slug, id);
    const present = Object.fromEntries(
      Object.entries(structuredClone(options)).filter(([, v]) => v !== undefined),
    );
    return this.save({ ...current, ...changes, ...present, category });
  }

  async delete(id: string) {
    const current = this.products.get(id);
    this.products.delete(id);
    return current ? this.resolve(current) : null;
  }

  async reorder(orderedIds: string[]) {
    orderedIds.forEach((id, position) => {
      const product = this.products.get(id);
      if (product) this.products.set(id, { ...product, position });
    });
    return this.list();
  }

  async addImage(productId: string, key: string) {
    const current = this.products.get(productId);
    if (!current) return null;
    const image: ProductImage = { id: randomUUID(), key, position: current.images.length };
    return this.save({ ...current, images: [...current.images, image] });
  }

  async removeImage(productId: string, imageId: string) {
    const current = this.products.get(productId);
    const removed = current?.images.find((image) => image.id === imageId);
    if (!current || !removed) return null;
    const images = current.images
      .filter((image) => image.id !== imageId)
      .map((image, position) => ({ ...image, position }));
    this.save({ ...current, images });
    return removed;
  }

  async reorderImages(productId: string, orderedImageIds: string[]) {
    const current = this.products.get(productId);
    if (!current) return null;
    const byId = new Map(current.images.map((image) => [image.id, image]));
    const images = orderedImageIds.map((id, position) => ({ ...byId.get(id)!, position }));
    return this.save({ ...current, images });
  }

  private save(product: Stored) {
    const updated = { ...product, updatedAt: new Date() };
    this.products.set(product.id, updated);
    return this.resolve(updated);
  }
}

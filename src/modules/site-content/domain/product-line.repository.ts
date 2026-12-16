import type {
  ProductLine,
  ProductLineContent,
  ProductLinesHeader,
} from './product-line.js';

export type ProductLineChanges = Partial<
  ProductLineContent & { imageKey: string | null }
>;

/** Persistence port for the product line cards. */
export interface ProductLineRepository {
  /** All of them, sorted by `position`. */
  list(): Promise<ProductLine[]>;
  findById(id: string): Promise<ProductLine | null>;
  count(): Promise<number>;
  /** Adds it at the end, without an image. */
  create(content: ProductLineContent): Promise<ProductLine>;
  update(id: string, changes: ProductLineChanges): Promise<ProductLine | null>;
  delete(id: string): Promise<ProductLine | null>;
  reorder(orderedIds: string[]): Promise<ProductLine[]>;
}

/** Port for the section title and description. */
export interface ProductLinesHeaderRepository {
  /** null if it was never edited (the defaults are used). */
  find(): Promise<ProductLinesHeader | null>;
  save(header: ProductLinesHeader): Promise<ProductLinesHeader>;
}

export const PRODUCT_LINE_REPOSITORY = Symbol('PRODUCT_LINE_REPOSITORY');
export const PRODUCT_LINES_HEADER_REPOSITORY = Symbol(
  'PRODUCT_LINES_HEADER_REPOSITORY',
);

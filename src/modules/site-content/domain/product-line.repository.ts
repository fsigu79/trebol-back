import type {
  ProductLine,
  ProductLineContent,
  ProductLinesHeader,
} from './product-line.js';

export type ProductLineChanges = Partial<
  ProductLineContent & { imageKey: string | null }
>;

/** Puerto de persistencia de las tarjetas de product lines. */
export interface ProductLineRepository {
  /** Todas, ordenadas por `position`. */
  list(): Promise<ProductLine[]>;
  findById(id: string): Promise<ProductLine | null>;
  count(): Promise<number>;
  /** La agrega al final, sin imagen. */
  create(content: ProductLineContent): Promise<ProductLine>;
  update(id: string, changes: ProductLineChanges): Promise<ProductLine | null>;
  delete(id: string): Promise<ProductLine | null>;
  reorder(orderedIds: string[]): Promise<ProductLine[]>;
}

/** Puerto del título y descripción de la sección. */
export interface ProductLinesHeaderRepository {
  /** null si nunca se editó (se usan los valores por defecto). */
  find(): Promise<ProductLinesHeader | null>;
  save(header: ProductLinesHeader): Promise<ProductLinesHeader>;
}

export const PRODUCT_LINE_REPOSITORY = Symbol('PRODUCT_LINE_REPOSITORY');
export const PRODUCT_LINES_HEADER_REPOSITORY = Symbol(
  'PRODUCT_LINES_HEADER_REPOSITORY',
);

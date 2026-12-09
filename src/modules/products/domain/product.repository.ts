import type { Product, ProductContent, ProductImage, ProductOptions } from './product.js';

/** Puerto de persistencia de productos y sus fotos. */
export interface ProductRepository {
  /** Todos, ordenados por `position`, con sus fotos en orden. */
  list(): Promise<Product[]>;
  findById(id: string): Promise<Product | null>;
  /**
   * Lo agrega al final, sin fotos, con sus opciones (en una transacción).
   * Lanza BusinessRuleError si la categoría o alguna opción no existe.
   */
  create(content: ProductContent, options: ProductOptions): Promise<Product>;
  /**
   * Cada lista de `options` presente reemplaza la actual (en ese orden); las ausentes no cambian.
   * Todo en una transacción. Null si el producto no existe.
   */
  update(
    id: string,
    changes: Partial<ProductContent>,
    options?: Partial<ProductOptions>,
  ): Promise<Product | null>;
  /** Borra el producto y sus fotos (registros); devuelve lo borrado para limpiar archivos. */
  delete(id: string): Promise<Product | null>;
  reorder(orderedIds: string[]): Promise<Product[]>;

  /** Agrega la foto al final de la galería del producto. */
  addImage(productId: string, key: string): Promise<Product | null>;
  /** Devuelve la foto quitada (para borrar su archivo) o null si no existe. */
  removeImage(productId: string, imageId: string): Promise<ProductImage | null>;
  reorderImages(productId: string, orderedImageIds: string[]): Promise<Product | null>;
}

export const PRODUCT_REPOSITORY = Symbol('PRODUCT_REPOSITORY');

import type { Product, ProductContent, ProductImage, ProductOptions } from './product.js';

/** Persistence port for products and their photos. */
export interface ProductRepository {
  /** All of them, sorted by `position`, with their photos in order. */
  list(): Promise<Product[]>;
  findById(id: string): Promise<Product | null>;
  /** The existing ones among those ids (no guaranteed order); missing ones are skipped. */
  findByIds(ids: string[]): Promise<Product[]>;
  /** The product with that slug (exact, already normalized), active or not. */
  findBySlug(slug: string): Promise<Product | null>;
  /**
   * Appends it at the end, without photos, with its options (in a transaction).
   * Throws BusinessRuleError if the category or any option doesn't exist
   * and ConflictError if another product already uses the slug.
   */
  create(content: ProductContent, options: ProductOptions): Promise<Product>;
  /**
   * Each list present in `options` replaces the current one (in that order); missing ones don't change.
   * All in one transaction. Null if the product doesn't exist; ConflictError if the slug is taken.
   */
  update(
    id: string,
    changes: Partial<ProductContent>,
    options?: Partial<ProductOptions>,
  ): Promise<Product | null>;
  /** Deletes the product and its photos (records); returns what was deleted to clean up files. */
  delete(id: string): Promise<Product | null>;
  reorder(orderedIds: string[]): Promise<Product[]>;

  /** Appends the photo at the end of the product's gallery. */
  addImage(productId: string, key: string): Promise<Product | null>;
  /** Returns the removed photo (to delete its file) or null if it doesn't exist. */
  removeImage(productId: string, imageId: string): Promise<ProductImage | null>;
  reorderImages(productId: string, orderedImageIds: string[]): Promise<Product | null>;
}

export const PRODUCT_REPOSITORY = Symbol('PRODUCT_REPOSITORY');

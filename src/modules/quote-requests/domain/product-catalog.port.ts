/** Lo que la solicitud copia de cada producto al enviarse. */
export interface QuotableProduct {
  id: string;
  name: string;
  slug: string;
  /** Categoría activa, o null. */
  categoryName: string | null;
}

/**
 * Puerto hacia el catálogo de productos: de los ids pedidos, los que están publicados
 * (activos y con foto, la misma regla del catálogo público). Los demás se omiten.
 */
export interface ProductCatalog {
  findPublished(ids: string[]): Promise<QuotableProduct[]>;
}

export const PRODUCT_CATALOG = Symbol('PRODUCT_CATALOG');

/** Lo que la solicitud copia de cada producto al enviarse. */
export interface QuotableProduct {
  id: string;
  name: string;
  slug: string;
  /** Categoría activa, o null. */
  categoryName: string | null;
}

/**
 * Ficha actual de un producto pedido, para el detalle de la solicitud en el admin:
 * foto, opciones activas (colores, largos, cajas) y ficha técnica. No se guarda en la solicitud.
 */
export interface QuotedProductReference {
  id: string;
  /** Activo y con foto: hoy se ve en el sitio. */
  isPublished: boolean;
  imageUrl: string | null;
  colors: { name: string; hex: string }[];
  stemLengths: { label: string; detail: string | null }[];
  boxes: { name: string; detail: string | null; stemsPerBox: number }[];
  specs: { label: string; value: string }[];
}

/**
 * Puerto hacia el catálogo de productos: de los ids pedidos, los que están publicados
 * (activos y con foto, la misma regla del catálogo público). Los demás se omiten.
 * `findReferences`: la ficha actual de los que existen, publicados o no.
 */
export interface ProductCatalog {
  findPublished(ids: string[]): Promise<QuotableProduct[]>;
  findReferences(ids: string[]): Promise<QuotedProductReference[]>;
}

export const PRODUCT_CATALOG = Symbol('PRODUCT_CATALOG');

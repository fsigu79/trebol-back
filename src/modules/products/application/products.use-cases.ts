import { Inject, Injectable } from '@nestjs/common';
import { NotFoundError } from '../../../shared/domain/domain.error.js';
import {
  MEDIA_STORAGE,
  type MediaStorage,
} from '../../../shared/application/ports/media-storage.port.js';
import {
  assertCanAddImage,
  assertCanBeActive,
  assertCanRemoveImage,
  assertIsPermutation,
  isValidSlug,
  normalizeProductContent,
  normalizeProductDetails,
  normalizeProductOptions,
  normalizeSlug,
  slugBaseFor,
  slugCandidate,
  slugTaken,
  type Product,
  type ProductBox,
  type ProductCategory,
  type ProductColor,
  type ProductStemLength,
  type ProductContent,
  type ProductInput,
  type ProductSpec,
} from '../domain/product.js';
import {
  PRODUCT_REPOSITORY,
  type ProductRepository,
} from '../domain/product.repository.js';

export interface ProductImageView {
  id: string;
  url: string;
}

/** Lo que recibe el admin: el producto completo con las URLs públicas de sus fotos. */
export interface ProductView extends ProductContent {
  id: string;
  position: number;
  /** En orden; la primera es la principal. */
  images: ProductImageView[];
  category: ProductCategory | null;
  /** Configuración, cada lista en su orden. */
  colors: ProductColor[];
  stemLengths: ProductStemLength[];
  boxes: ProductBox[];
  /** Ficha técnica, en orden. */
  specs: ProductSpec[];
  updatedAt: Date;
}

/** Lo que recibe trebol-web: solo lo necesario para mostrarlo. */
export interface PublishedProductView {
  id: string;
  /** Para armar la URL del detalle en el sitio. */
  slug: string;
  name: string;
  /** La foto principal. */
  imageUrl: string;
  /** Todas, en orden (la primera es `imageUrl`). */
  images: string[];
  /** Nombre de su categoría, o null (también si está desactivada). */
  category: string | null;
}

const notFound = () => new NotFoundError('El producto no existe o ya fue borrado');
const imageNotFound = () => new NotFoundError('La foto no existe o ya fue quitada');

abstract class ProductUseCase {
  constructor(
    @Inject(PRODUCT_REPOSITORY) protected readonly products: ProductRepository,
    @Inject(MEDIA_STORAGE) protected readonly media: MediaStorage,
  ) {}

  protected toView(product: Product): ProductView {
    return {
      id: product.id,
      position: product.position,
      isActive: product.isActive,
      isBestSeller: product.isBestSeller,
      name: product.name,
      slug: product.slug,
      subtitle: product.subtitle,
      description: product.description,
      categoryId: product.categoryId,
      category: product.category,
      images: product.images.map((image) => ({ id: image.id, url: this.media.url(image.key) })),
      colors: product.colors,
      stemLengths: product.stemLengths,
      boxes: product.boxes,
      specs: product.specs,
      updatedAt: product.updatedAt,
    };
  }

  protected async require(id: string): Promise<Product> {
    const product = await this.products.findById(id);
    if (!product) throw notFound();
    return product;
  }

  /** ConflictError si otro producto (no `ownId`) ya usa el slug. */
  protected async assertSlugFree(slug: string, ownId?: string): Promise<void> {
    const owner = await this.products.findBySlug(slug);
    if (owner && owner.id !== ownId) throw slugTaken();
  }

  protected async deleteQuietly(key: string): Promise<void> {
    await this.media.delete(key).catch(() => undefined);
  }
}

/** Público (trebol-web, sección "Best Sellers"): los activos marcados como best seller, con foto, en orden. */
@Injectable()
export class ListPublishedProductsUseCase extends ProductUseCase {
  async execute(): Promise<PublishedProductView[]> {
    return (await this.products.list())
      .filter((p) => p.isActive && p.isBestSeller && p.images.length > 0)
      .map((p) => {
        const images = p.images.map((image) => this.media.url(image.key));
        return { id: p.id, slug: p.slug, name: p.name, imageUrl: images[0], images, category: p.category?.isActive ? p.category.name : null };
      });
  }
}

/** Producto del catálogo público ("All Products" del sitio). Solo lleva opciones y categoría activas. */
export interface CatalogProductView {
  id: string;
  /** Para enlazar a su página: GET /products/catalog/:slug. */
  slug: string;
  name: string;
  imageUrl: string;
  isBestSeller: boolean;
  category: { id: string; name: string } | null;
  colors: { id: string; name: string; hex: string }[];
  stemLengths: { id: string; label: string; detail: string | null }[];
}

/** Lo que se publica de cada producto: solo con foto y activo. */
const isPublished = (p: Product) => p.isActive && p.images.length > 0;

/** Categoría y opciones que el sitio puede mostrar (solo las activas, en el orden del producto). */
function publicOptions(p: Product) {
  return {
    category: p.category?.isActive ? { id: p.category.id, name: p.category.name } : null,
    colors: p.colors.filter((c) => c.isActive).map(({ id, name, hex }) => ({ id, name, hex })),
    stemLengths: p.stemLengths
      .filter((l) => l.isActive)
      .map(({ id, label, detail }) => ({ id, label, detail })),
  };
}

/** Catálogo del sitio: todos los productos activos con foto, en el orden del admin. */
@Injectable()
export class ListCatalogProductsUseCase extends ProductUseCase {
  async execute(): Promise<CatalogProductView[]> {
    return (await this.products.list()).filter(isPublished).map((p) => {
      const { category, colors, stemLengths } = publicOptions(p);
      return {
        id: p.id,
        slug: p.slug,
        name: p.name,
        imageUrl: this.media.url(p.images[0].key),
        isBestSeller: p.isBestSeller,
        category,
        colors,
        stemLengths,
      };
    });
  }
}

/** Página de un producto en el sitio (GET /products/catalog/:slug). Solo opciones y categoría activas. */
export interface CatalogProductDetailView {
  id: string;
  slug: string;
  name: string;
  subtitle: string | null;
  description: string | null;
  specs: ProductSpec[];
  /** Galería en orden; la primera es la principal. */
  images: ProductImageView[];
  category: { id: string; name: string } | null;
  colors: { id: string; name: string; hex: string }[];
  stemLengths: { id: string; label: string; detail: string | null }[];
  boxes: { boxTypeId: string; name: string; detail: string | null; stemsPerBox: number }[];
}

const notPublished = () => new NotFoundError('El producto no existe o no está publicado');

/** Público: un producto activo y con foto, por su slug. Si no, 404 (no revela si existe inactivo). */
@Injectable()
export class GetCatalogProductUseCase extends ProductUseCase {
  async execute(slug: string): Promise<CatalogProductDetailView> {
    const normalized = normalizeSlug(slug);
    const p = isValidSlug(normalized) ? await this.products.findBySlug(normalized) : null;
    if (!p || !isPublished(p)) throw notPublished();
    return {
      id: p.id,
      slug: p.slug,
      name: p.name,
      subtitle: p.subtitle,
      description: p.description,
      specs: p.specs.map(({ label, value }) => ({ label, value })),
      images: p.images.map((image) => ({ id: image.id, url: this.media.url(image.key) })),
      ...publicOptions(p),
      boxes: p.boxes
        .filter((b) => b.isActive)
        .map(({ boxTypeId, name, detail, stemsPerBox }) => ({ boxTypeId, name, detail, stemsPerBox })),
    };
  }
}

/** Datos de un producto publicado que otros módulos guardan como referencia (p. ej. una cotización). */
export interface PublishedProductSummary {
  id: string;
  name: string;
  slug: string;
  /** Nombre de su categoría si está activa; si no, null (igual que en el sitio). */
  categoryName: string | null;
}

/**
 * Para otros módulos (se exporta desde ProductsModule): de esos ids, los que están publicados
 * con la misma regla del catálogo (activos y con foto). Los demás se omiten.
 */
@Injectable()
export class FindPublishedProductsUseCase extends ProductUseCase {
  async execute(ids: string[]): Promise<PublishedProductSummary[]> {
    if (!ids.length) return [];
    return (await this.products.findByIds([...new Set(ids)])).filter(isPublished).map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      categoryName: p.category?.isActive ? p.category.name : null,
    }));
  }
}

/**
 * Ficha actual de un producto, tal como la vería el cliente en el sitio (solo opciones activas),
 * más si hoy está publicado. Para otros módulos (se exporta desde ProductsModule).
 */
export interface ProductReferenceView {
  id: string;
  /** Activo y con foto: hoy se ve en el sitio. */
  isPublished: boolean;
  /** La foto principal, o null si no tiene. */
  imageUrl: string | null;
  colors: { name: string; hex: string }[];
  stemLengths: { label: string; detail: string | null }[];
  boxes: { name: string; detail: string | null; stemsPerBox: number }[];
  specs: ProductSpec[];
}

/**
 * Para otros módulos (se exporta desde ProductsModule): la ficha actual de esos ids, publicados
 * o no. Los que no existen se omiten.
 */
@Injectable()
export class FindProductReferencesUseCase extends ProductUseCase {
  async execute(ids: string[]): Promise<ProductReferenceView[]> {
    if (!ids.length) return [];
    return (await this.products.findByIds([...new Set(ids)])).map((p) => {
      const { colors, stemLengths } = publicOptions(p);
      return {
        id: p.id,
        isPublished: isPublished(p),
        imageUrl: p.images.length ? this.media.url(p.images[0].key) : null,
        colors: colors.map(({ name, hex }) => ({ name, hex })),
        stemLengths: stemLengths.map(({ label, detail }) => ({ label, detail })),
        boxes: p.boxes
          .filter((b) => b.isActive)
          .map(({ name, detail, stemsPerBox }) => ({ name, detail, stemsPerBox })),
        specs: p.specs.map(({ label, value }) => ({ label, value })),
      };
    });
  }
}

export interface SlugAvailabilityView {
  /** El slug ya normalizado (recortado y en minúsculas), como se guardaría. */
  slug: string;
  /** Cumple el formato (minúsculas, números y guiones entre palabras, hasta 120). */
  valid: boolean;
  /** Válido y sin otro producto que lo use (`excludeId` = el producto que se está editando). */
  available: boolean;
}

/** Admin: validación en vivo del slug mientras se escribe. */
@Injectable()
export class CheckProductSlugUseCase extends ProductUseCase {
  async execute(slug: string, excludeId?: string): Promise<SlugAvailabilityView> {
    const normalized = normalizeSlug(slug);
    if (!isValidSlug(normalized)) return { slug: normalized, valid: false, available: false };
    const owner = await this.products.findBySlug(normalized);
    return { slug: normalized, valid: true, available: !owner || owner.id === excludeId };
  }
}

@Injectable()
export class ListProductsUseCase extends ProductUseCase {
  async execute(): Promise<ProductView[]> {
    return (await this.products.list()).map((p) => this.toView(p));
  }
}

@Injectable()
export class GetProductUseCase extends ProductUseCase {
  async execute(id: string): Promise<ProductView> {
    return this.toView(await this.require(id));
  }
}

/** Se crea sin fotos, así que nace inactivo si así se pide; el admin lo activa tras subirlas. */
@Injectable()
export class CreateProductUseCase extends ProductUseCase {
  async execute(input: ProductInput): Promise<ProductView> {
    const content = normalizeProductContent(input);
    const details = normalizeProductDetails(input);
    const options = normalizeProductOptions(input);
    assertCanBeActive(content.isActive, 0);
    let slug: string;
    if (details.slug !== undefined) {
      await this.assertSlugFree(details.slug);
      slug = details.slug;
    } else {
      slug = await this.freeSlugFor(content.name);
    }
    const saved = await this.products.create(
      { ...content, slug, subtitle: details.subtitle ?? null, description: details.description ?? null },
      {
        colorIds: options.colorIds ?? [],
        stemLengthIds: options.stemLengthIds ?? [],
        boxes: options.boxes ?? [],
        specs: options.specs ?? [],
      },
    );
    return this.toView(saved);
  }

  /** Slug del nombre; si está ocupado, base-2, base-3… */
  private async freeSlugFor(name: string): Promise<string> {
    const base = slugBaseFor(name);
    for (let n = 1; ; n++) {
      const candidate = slugCandidate(base, n);
      if (!(await this.products.findBySlug(candidate))) return candidate;
    }
  }
}

@Injectable()
export class UpdateProductUseCase extends ProductUseCase {
  async execute(id: string, input: ProductInput): Promise<ProductView> {
    const content = normalizeProductContent(input);
    // Lo ausente se conserva (listas, slug y textos): la lista del admin edita solo nombre y estado.
    const details = normalizeProductDetails(input);
    const options = normalizeProductOptions(input);
    const current = await this.require(id);
    assertCanBeActive(content.isActive, current.images.length);
    if (details.slug !== undefined && details.slug !== current.slug) {
      await this.assertSlugFree(details.slug, id);
    }
    const saved = await this.products.update(id, { ...content, ...details }, options);
    if (!saved) throw notFound();
    return this.toView(saved);
  }
}

@Injectable()
export class DeleteProductUseCase extends ProductUseCase {
  async execute(id: string): Promise<void> {
    const deleted = await this.products.delete(id);
    if (!deleted) throw notFound();
    await Promise.all(deleted.images.map((image) => this.deleteQuietly(image.key)));
  }
}

@Injectable()
export class ReorderProductsUseCase extends ProductUseCase {
  async execute(orderedIds: string[]): Promise<ProductView[]> {
    const existing = await this.products.list();
    assertIsPermutation(existing.map((p) => p.id), orderedIds);
    return (await this.products.reorder(orderedIds)).map((p) => this.toView(p));
  }
}

@Injectable()
export class AddProductImageUseCase extends ProductUseCase {
  /** `key`: el archivo que el adaptador HTTP acaba de guardar. */
  async execute(productId: string, key: string): Promise<ProductView> {
    try {
      assertCanAddImage((await this.require(productId)).images.length);
      const saved = await this.products.addImage(productId, key);
      if (!saved) throw notFound();
      return this.toView(saved);
    } catch (error) {
      await this.deleteQuietly(key); // no dejar el archivo huérfano
      throw error;
    }
  }
}

@Injectable()
export class RemoveProductImageUseCase extends ProductUseCase {
  async execute(productId: string, imageId: string): Promise<ProductView> {
    const product = await this.require(productId);
    if (!product.images.some((image) => image.id === imageId)) throw imageNotFound();
    assertCanRemoveImage(product);
    const removed = await this.products.removeImage(productId, imageId);
    if (!removed) throw imageNotFound();
    await this.deleteQuietly(removed.key);
    return this.toView(await this.require(productId));
  }
}

@Injectable()
export class ReorderProductImagesUseCase extends ProductUseCase {
  async execute(productId: string, orderedImageIds: string[]): Promise<ProductView> {
    const product = await this.require(productId);
    assertIsPermutation(product.images.map((image) => image.id), orderedImageIds);
    const saved = await this.products.reorderImages(productId, orderedImageIds);
    if (!saved) throw notFound();
    return this.toView(saved);
  }
}

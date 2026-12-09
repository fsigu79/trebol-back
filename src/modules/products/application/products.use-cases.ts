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
  normalizeProductContent,
  normalizeProductOptions,
  type Product,
  type ProductBox,
  type ProductCategory,
  type ProductColor,
  type ProductStemLength,
  type ProductContent,
  type ProductInput,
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
  updatedAt: Date;
}

/** Lo que recibe trebol-web: solo lo necesario para mostrarlo. */
export interface PublishedProductView {
  id: string;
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
      categoryId: product.categoryId,
      category: product.category,
      images: product.images.map((image) => ({ id: image.id, url: this.media.url(image.key) })),
      colors: product.colors,
      stemLengths: product.stemLengths,
      boxes: product.boxes,
      updatedAt: product.updatedAt,
    };
  }

  protected async require(id: string): Promise<Product> {
    const product = await this.products.findById(id);
    if (!product) throw notFound();
    return product;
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
        return { id: p.id, name: p.name, imageUrl: images[0], images, category: p.category?.isActive ? p.category.name : null };
      });
  }
}

/** Producto del catálogo público ("All Products" del sitio). Solo lleva opciones y categoría activas. */
export interface CatalogProductView {
  id: string;
  name: string;
  imageUrl: string;
  isBestSeller: boolean;
  category: { id: string; name: string } | null;
  colors: { id: string; name: string; hex: string }[];
  stemLengths: { id: string; label: string; detail: string | null }[];
}

/** Catálogo del sitio: todos los productos activos con foto, en el orden del admin. */
@Injectable()
export class ListCatalogProductsUseCase extends ProductUseCase {
  async execute(): Promise<CatalogProductView[]> {
    return (await this.products.list())
      .filter((p) => p.isActive && p.images.length > 0)
      .map((p) => ({
        id: p.id,
        name: p.name,
        imageUrl: this.media.url(p.images[0].key),
        isBestSeller: p.isBestSeller,
        category: p.category?.isActive ? { id: p.category.id, name: p.category.name } : null,
        colors: p.colors.filter((c) => c.isActive).map(({ id, name, hex }) => ({ id, name, hex })),
        stemLengths: p.stemLengths
          .filter((l) => l.isActive)
          .map(({ id, label, detail }) => ({ id, label, detail })),
      }));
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
    const options = normalizeProductOptions(input);
    assertCanBeActive(content.isActive, 0);
    const saved = await this.products.create(content, {
      colorIds: options.colorIds ?? [],
      stemLengthIds: options.stemLengthIds ?? [],
      boxes: options.boxes ?? [],
    });
    return this.toView(saved);
  }
}

@Injectable()
export class UpdateProductUseCase extends ProductUseCase {
  async execute(id: string, input: ProductInput): Promise<ProductView> {
    const content = normalizeProductContent(input);
    // Las listas ausentes se conservan: la lista del admin edita solo nombre y estado.
    const options = normalizeProductOptions(input);
    const current = await this.require(id);
    assertCanBeActive(content.isActive, current.images.length);
    const saved = await this.products.update(id, content, options);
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

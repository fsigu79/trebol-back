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

/** What the admin receives: the full product with the public URLs of its photos. */
export interface ProductView extends ProductContent {
  id: string;
  position: number;
  /** In order; the first one is the main photo. */
  images: ProductImageView[];
  category: ProductCategory | null;
  /** Configuration, each list in its order. */
  colors: ProductColor[];
  stemLengths: ProductStemLength[];
  boxes: ProductBox[];
  /** Specifications, in order. */
  specs: ProductSpec[];
  updatedAt: Date;
}

/** What trebol-web receives: only what it needs to display it. */
export interface PublishedProductView {
  id: string;
  /** To build the detail URL on the site. */
  slug: string;
  name: string;
  /** The main photo. */
  imageUrl: string;
  /** All of them, in order (the first one is `imageUrl`). */
  images: string[];
  /** Its category name, or null (also when the category is inactive). */
  category: string | null;
}

const notFound = () => new NotFoundError('The product does not exist or was already deleted');
const imageNotFound = () => new NotFoundError('The photo does not exist or was already removed');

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
      longDescription: product.longDescription,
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

  /** ConflictError if another product (not `ownId`) already uses the slug. */
  protected async assertSlugFree(slug: string, ownId?: string): Promise<void> {
    const owner = await this.products.findBySlug(slug);
    if (owner && owner.id !== ownId) throw slugTaken();
  }

  protected async deleteQuietly(key: string): Promise<void> {
    await this.media.delete(key).catch(() => undefined);
  }
}

/** Public (trebol-web, "Best Sellers" section): active products marked as best seller, with a photo, in order. */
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

/** Product in the public catalog (the site's "All Products"). Only carries active options and category. */
export interface CatalogProductView {
  id: string;
  /** To link to its page: GET /products/catalog/:slug. */
  slug: string;
  name: string;
  imageUrl: string;
  isBestSeller: boolean;
  category: { id: string; name: string } | null;
  colors: { id: string; name: string; hex: string }[];
  stemLengths: { id: string; label: string; detail: string | null }[];
}

/** Which products get published: only active ones with a photo. */
const isPublished = (p: Product) => p.isActive && p.images.length > 0;

/** Category and options the site may show (only active ones, in the product's order). */
function publicOptions(p: Product) {
  return {
    category: p.category?.isActive ? { id: p.category.id, name: p.category.name } : null,
    colors: p.colors.filter((c) => c.isActive).map(({ id, name, hex }) => ({ id, name, hex })),
    stemLengths: p.stemLengths
      .filter((l) => l.isActive)
      .map(({ id, label, detail }) => ({ id, label, detail })),
  };
}

/** Site catalog: every active product with a photo, in the admin's order. */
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

/** A product's page on the site (GET /products/catalog/:slug). Only active options and category. */
export interface CatalogProductDetailView {
  id: string;
  slug: string;
  name: string;
  subtitle: string | null;
  description: string | null;
  longDescription: string | null;
  specs: ProductSpec[];
  /** Gallery in order; the first one is the main photo. */
  images: ProductImageView[];
  category: { id: string; name: string } | null;
  colors: { id: string; name: string; hex: string }[];
  stemLengths: { id: string; label: string; detail: string | null }[];
  boxes: {
    boxTypeId: string;
    name: string;
    detail: string | null;
    stemsPerBox: number;
    /** Null when the product isn't sold by the bunch. */
    stemsPerBunch: number | null;
  }[];
}

const notPublished = () => new NotFoundError('The product does not exist or is not published');

/** Public: an active product with a photo, by its slug. Otherwise 404 (doesn't reveal an inactive one exists). */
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
      longDescription: p.longDescription,
      specs: p.specs.map(({ label, value }) => ({ label, value })),
      images: p.images.map((image) => ({ id: image.id, url: this.media.url(image.key) })),
      ...publicOptions(p),
      boxes: p.boxes
        .filter((b) => b.isActive)
        .map(({ boxTypeId, name, detail, stemsPerBox, stemsPerBunch }) => ({
          boxTypeId,
          name,
          detail,
          stemsPerBox,
          stemsPerBunch,
        })),
    };
  }
}

/** Data of a published product that other modules store as a reference (e.g. a quote). */
export interface PublishedProductSummary {
  id: string;
  name: string;
  slug: string;
  /** Its category name if active; otherwise null (same as on the site). */
  categoryName: string | null;
}

/**
 * For other modules (exported from ProductsModule): of those ids, the ones that are published
 * under the same catalog rule (active and with a photo). The rest are skipped.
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
 * A product's current details, as the customer would see them on the site (only active options),
 * plus whether it is published today. For other modules (exported from ProductsModule).
 */
export interface ProductReferenceView {
  id: string;
  /** Active and with a photo: visible on the site today. */
  isPublished: boolean;
  /** The main photo, or null if it has none. */
  imageUrl: string | null;
  colors: { name: string; hex: string }[];
  stemLengths: { label: string; detail: string | null }[];
  boxes: { name: string; detail: string | null; stemsPerBox: number }[];
  specs: ProductSpec[];
}

/**
 * For other modules (exported from ProductsModule): the current details of those ids, published
 * or not. The ones that don't exist are skipped.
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
  /** The normalized slug (trimmed and lowercased), as it would be saved. */
  slug: string;
  /** Matches the format (lowercase letters, digits and hyphens between words, up to 120). */
  valid: boolean;
  /** Valid and not used by another product (`excludeId` = the product being edited). */
  available: boolean;
}

/** Admin: live slug validation while typing. */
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

/** It's created without photos, so it must start inactive; the admin activates it after uploading them. */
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
      {
        ...content,
        slug,
        subtitle: details.subtitle ?? null,
        description: details.description ?? null,
        longDescription: details.longDescription ?? null,
      },
      {
        colorIds: options.colorIds ?? [],
        stemLengthIds: options.stemLengthIds ?? [],
        boxes: options.boxes ?? [],
        specs: options.specs ?? [],
      },
    );
    return this.toView(saved);
  }

  /** Slug from the name; if taken, base-2, base-3… */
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
    // Missing fields are kept (lists, slug and texts): the admin list only edits name and status.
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
  /** `key`: the file the HTTP adapter just saved. */
  async execute(productId: string, key: string): Promise<ProductView> {
    try {
      assertCanAddImage((await this.require(productId)).images.length);
      const saved = await this.products.addImage(productId, key);
      if (!saved) throw notFound();
      return this.toView(saved);
    } catch (error) {
      await this.deleteQuietly(key); // don't leave the file orphaned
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

import { Module } from '@nestjs/common';
import { MediaStorageModule } from '../../shared/infrastructure/storage/media-storage.module.js';
import {
  AddProductImageUseCase,
  CheckProductSlugUseCase,
  CreateProductUseCase,
  DeleteProductUseCase,
  FindProductReferencesUseCase,
  FindPublishedProductsUseCase,
  GetCatalogProductUseCase,
  GetProductUseCase,
  ListCatalogProductsUseCase,
  ListProductsUseCase,
  ListPublishedProductsUseCase,
  RemoveProductImageUseCase,
  ReorderProductImagesUseCase,
  ReorderProductsUseCase,
  UpdateProductUseCase,
} from './application/products.use-cases.js';
import { PRODUCT_REPOSITORY } from './domain/product.repository.js';
import { DrizzleProductRepository } from './infrastructure/drizzle-product.repository.js';
import { ProductsController } from './infrastructure/products.controller.js';

/** Catalog products (name, status and photos). Active ones are shown on trebol-web. */
@Module({
  imports: [MediaStorageModule],
  controllers: [ProductsController],
  providers: [
    { provide: PRODUCT_REPOSITORY, useClass: DrizzleProductRepository },
    ListPublishedProductsUseCase,
    ListCatalogProductsUseCase,
    GetCatalogProductUseCase,
    CheckProductSlugUseCase,
    ListProductsUseCase,
    GetProductUseCase,
    CreateProductUseCase,
    UpdateProductUseCase,
    DeleteProductUseCase,
    ReorderProductsUseCase,
    AddProductImageUseCase,
    RemoveProductImageUseCase,
    ReorderProductImagesUseCase,
    FindPublishedProductsUseCase,
    FindProductReferencesUseCase,
  ],
  // Quotes validate and copy the selected products, and the admin sees their current details.
  exports: [FindPublishedProductsUseCase, FindProductReferencesUseCase],
})
export class ProductsModule {}

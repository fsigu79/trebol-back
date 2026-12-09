import { Module } from '@nestjs/common';
import { MediaStorageModule } from '../../shared/infrastructure/storage/media-storage.module.js';
import {
  AddProductImageUseCase,
  CreateProductUseCase,
  DeleteProductUseCase,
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

/** Productos del catálogo (nombre, estado y fotos). Los activos se muestran en trebol-web. */
@Module({
  imports: [MediaStorageModule],
  controllers: [ProductsController],
  providers: [
    { provide: PRODUCT_REPOSITORY, useClass: DrizzleProductRepository },
    ListPublishedProductsUseCase,
    ListCatalogProductsUseCase,
    ListProductsUseCase,
    GetProductUseCase,
    CreateProductUseCase,
    UpdateProductUseCase,
    DeleteProductUseCase,
    ReorderProductsUseCase,
    AddProductImageUseCase,
    RemoveProductImageUseCase,
    ReorderProductImagesUseCase,
  ],
})
export class ProductsModule {}

import { Injectable } from '@nestjs/common';
import {
  FindProductReferencesUseCase,
  FindPublishedProductsUseCase,
} from '../../products/application/products.use-cases.js';
import type {
  ProductCatalog,
  QuotableProduct,
  QuotedProductReference,
} from '../domain/product-catalog.port.js';

/** ProductCatalog port adapter: uses the use cases exported by ProductsModule. */
@Injectable()
export class ProductsCatalogAdapter implements ProductCatalog {
  constructor(
    private readonly publishedProducts: FindPublishedProductsUseCase,
    private readonly productReferences: FindProductReferencesUseCase,
  ) {}

  findPublished(ids: string[]): Promise<QuotableProduct[]> {
    return this.publishedProducts.execute(ids);
  }

  findReferences(ids: string[]): Promise<QuotedProductReference[]> {
    return this.productReferences.execute(ids);
  }
}

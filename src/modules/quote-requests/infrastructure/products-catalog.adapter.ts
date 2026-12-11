import { Injectable } from '@nestjs/common';
import { FindPublishedProductsUseCase } from '../../products/application/products.use-cases.js';
import type { ProductCatalog, QuotableProduct } from '../domain/product-catalog.port.js';

/** Adaptador del puerto ProductCatalog: usa el caso de uso que exporta ProductsModule. */
@Injectable()
export class ProductsCatalogAdapter implements ProductCatalog {
  constructor(private readonly publishedProducts: FindPublishedProductsUseCase) {}

  findPublished(ids: string[]): Promise<QuotableProduct[]> {
    return this.publishedProducts.execute(ids);
  }
}

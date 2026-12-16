import { Module } from '@nestjs/common';
import { ProductsModule } from '../products/products.module.js';
import {
  DeleteQuoteRequestUseCase,
  GetQuoteRequestStatsUseCase,
  GetQuoteRequestUseCase,
  ListQuoteRequestsUseCase,
  SubmitQuoteRequestUseCase,
  UpdateQuoteRequestStatusUseCase,
} from './application/quote-requests.use-cases.js';
import { PRODUCT_CATALOG } from './domain/product-catalog.port.js';
import { QUOTE_REQUEST_REPOSITORY } from './domain/quote-request.repository.js';
import { DrizzleQuoteRequestRepository } from './infrastructure/drizzle-quote-request.repository.js';
import { ProductsCatalogAdapter } from './infrastructure/products-catalog.adapter.js';
import { QuoteRequestsController } from './infrastructure/quote-requests.controller.js';

/** Quote requests: come from the site's "Get Your Quote" form and are managed in the admin. */
@Module({
  // ProductsModule exports the use case that validates and copies the chosen products.
  imports: [ProductsModule],
  controllers: [QuoteRequestsController],
  providers: [
    { provide: QUOTE_REQUEST_REPOSITORY, useClass: DrizzleQuoteRequestRepository },
    { provide: PRODUCT_CATALOG, useClass: ProductsCatalogAdapter },
    SubmitQuoteRequestUseCase,
    ListQuoteRequestsUseCase,
    GetQuoteRequestUseCase,
    GetQuoteRequestStatsUseCase,
    UpdateQuoteRequestStatusUseCase,
    DeleteQuoteRequestUseCase,
  ],
})
export class QuoteRequestsModule {}

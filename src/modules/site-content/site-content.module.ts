import { Module } from '@nestjs/common';
import { MediaStorageModule } from '../../shared/infrastructure/storage/media-storage.module.js';
import {
  CreateHeroSlideUseCase,
  DeleteHeroSlideUseCase,
  GetHeroSlideUseCase,
  ListHeroSlidesUseCase,
  ListPublishedHeroSlidesUseCase,
  RemoveHeroSlideImageUseCase,
  ReorderHeroSlidesUseCase,
  SetHeroSlideImageUseCase,
  UpdateHeroSlideUseCase,
} from './application/hero-slides.use-cases.js';
import {
  CreateProductLineUseCase,
  DeleteProductLineUseCase,
  GetProductLineUseCase,
  GetProductLinesHeaderUseCase,
  GetPublishedProductLinesUseCase,
  ListProductLinesUseCase,
  RemoveProductLineImageUseCase,
  ReorderProductLinesUseCase,
  SetProductLineImageUseCase,
  UpdateProductLineUseCase,
  UpdateProductLinesHeaderUseCase,
} from './application/product-lines.use-cases.js';
import {
  GetHowToBuySectionUseCase,
  RemoveHowToBuyImageUseCase,
  SetHowToBuyImageUseCase,
  UpdateHowToBuySectionUseCase,
} from './application/how-to-buy-section.use-cases.js';
import { HOW_TO_BUY_SECTION_REPOSITORY } from './domain/how-to-buy-section.repository.js';
import { DrizzleHowToBuySectionRepository } from './infrastructure/drizzle-how-to-buy-section.repository.js';
import { HowToBuySectionController } from './infrastructure/how-to-buy-section.controller.js';
import {
  GetCertificationsSectionUseCase,
  RemoveCertificationsImageUseCase,
  SetCertificationsImageUseCase,
  UpdateCertificationsSectionUseCase,
} from './application/certifications-section.use-cases.js';
import { CERTIFICATIONS_SECTION_REPOSITORY } from './domain/certifications-section.repository.js';
import { CertificationsSectionController } from './infrastructure/certifications-section.controller.js';
import { DrizzleCertificationsSectionRepository } from './infrastructure/drizzle-certifications-section.repository.js';
import {
  GetOriginSectionUseCase,
  RemoveOriginImageUseCase,
  SetOriginImageUseCase,
  UpdateOriginSectionUseCase,
} from './application/origin-section.use-cases.js';
import { ORIGIN_SECTION_REPOSITORY } from './domain/origin-section.repository.js';
import { HERO_SLIDE_REPOSITORY } from './domain/hero-slide.repository.js';
import {
  PRODUCT_LINES_HEADER_REPOSITORY,
  PRODUCT_LINE_REPOSITORY,
} from './domain/product-line.repository.js';
import { DrizzleHeroSlideRepository } from './infrastructure/drizzle-hero-slide.repository.js';
import {
  DrizzleProductLineRepository,
  DrizzleProductLinesHeaderRepository,
} from './infrastructure/drizzle-product-line.repository.js';
import { DrizzleOriginSectionRepository } from './infrastructure/drizzle-origin-section.repository.js';
import { OriginSectionController } from './infrastructure/origin-section.controller.js';
import { HeroSlidesController } from './infrastructure/hero-slides.controller.js';
import { ProductLinesController } from './infrastructure/product-lines.controller.js';
import {
  GetLegalDocumentUseCase,
  UpdateLegalDocumentUseCase,
} from './application/legal-documents.use-cases.js';
import { LEGAL_DOCUMENT_REPOSITORY } from './domain/legal-document.repository.js';
import { DrizzleLegalDocumentRepository } from './infrastructure/drizzle-legal-document.repository.js';
import { LegalDocumentsController } from './infrastructure/legal-documents.controller.js';

/**
 * Contenido editable del sitio web (trebol-web), por sección.
 * Home: hero (carrusel de slides), product lines (grilla de 4 tarjetas), Our Origin, certificaciones y How to buy.
 * Legal: política de privacidad y términos de uso.
 */
@Module({
  imports: [MediaStorageModule],
  controllers: [
    HeroSlidesController,
    ProductLinesController,
    OriginSectionController,
    CertificationsSectionController,
    HowToBuySectionController,
    LegalDocumentsController,
  ],
  providers: [
    { provide: HERO_SLIDE_REPOSITORY, useClass: DrizzleHeroSlideRepository },
    ListPublishedHeroSlidesUseCase,
    ListHeroSlidesUseCase,
    GetHeroSlideUseCase,
    CreateHeroSlideUseCase,
    UpdateHeroSlideUseCase,
    DeleteHeroSlideUseCase,
    SetHeroSlideImageUseCase,
    RemoveHeroSlideImageUseCase,
    ReorderHeroSlidesUseCase,

    {
      provide: PRODUCT_LINE_REPOSITORY,
      useClass: DrizzleProductLineRepository,
    },
    {
      provide: PRODUCT_LINES_HEADER_REPOSITORY,
      useClass: DrizzleProductLinesHeaderRepository,
    },
    GetPublishedProductLinesUseCase,
    GetProductLinesHeaderUseCase,
    UpdateProductLinesHeaderUseCase,
    ListProductLinesUseCase,
    GetProductLineUseCase,
    CreateProductLineUseCase,
    UpdateProductLineUseCase,
    DeleteProductLineUseCase,
    SetProductLineImageUseCase,
    RemoveProductLineImageUseCase,
    ReorderProductLinesUseCase,

    {
      provide: ORIGIN_SECTION_REPOSITORY,
      useClass: DrizzleOriginSectionRepository,
    },
    GetOriginSectionUseCase,
    UpdateOriginSectionUseCase,
    SetOriginImageUseCase,
    RemoveOriginImageUseCase,

    {
      provide: CERTIFICATIONS_SECTION_REPOSITORY,
      useClass: DrizzleCertificationsSectionRepository,
    },
    GetCertificationsSectionUseCase,
    UpdateCertificationsSectionUseCase,
    SetCertificationsImageUseCase,
    RemoveCertificationsImageUseCase,

    {
      provide: HOW_TO_BUY_SECTION_REPOSITORY,
      useClass: DrizzleHowToBuySectionRepository,
    },
    GetHowToBuySectionUseCase,
    UpdateHowToBuySectionUseCase,
    SetHowToBuyImageUseCase,
    RemoveHowToBuyImageUseCase,

    {
      provide: LEGAL_DOCUMENT_REPOSITORY,
      useClass: DrizzleLegalDocumentRepository,
    },
    GetLegalDocumentUseCase,
    UpdateLegalDocumentUseCase,
  ],
})
export class SiteContentModule {}

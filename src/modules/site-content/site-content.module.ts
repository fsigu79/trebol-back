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
import {
  GetContactPageUseCase,
  RemoveContactBannerImageUseCase,
  RemoveSalesPersonPhotoUseCase,
  SetContactBannerImageUseCase,
  SetSalesPersonPhotoUseCase,
  UpdateContactPageUseCase,
} from './application/contact-page.use-cases.js';
import { CONTACT_PAGE_REPOSITORY } from './domain/contact-page.repository.js';
import { ContactPageController } from './infrastructure/contact-page.controller.js';
import { DrizzleContactPageRepository } from './infrastructure/drizzle-contact-page.repository.js';
import {
  GetFarmPageUseCase,
  RemoveFarmImageUseCase,
  RemoveFarmVideoThumbnailUseCase,
  SetFarmImageUseCase,
  SetFarmVideoThumbnailUseCase,
  UpdateFarmPageUseCase,
} from './application/farm-page.use-cases.js';
import { FARM_PAGE_REPOSITORY } from './domain/farm-page.repository.js';
import { DrizzleFarmPageRepository } from './infrastructure/drizzle-farm-page.repository.js';
import { FarmPageController } from './infrastructure/farm-page.controller.js';
import {
  GetQualityPageUseCase,
  RemoveQualityImageUseCase,
  SetQualityImageUseCase,
  UpdateQualityPageUseCase,
} from './application/quality-page.use-cases.js';
import { QUALITY_PAGE_REPOSITORY } from './domain/quality-page.repository.js';
import { DrizzleQualityPageRepository } from './infrastructure/drizzle-quality-page.repository.js';
import { QualityPageController } from './infrastructure/quality-page.controller.js';
import {
  GetHowToBuyPageUseCase,
  RemoveHowToBuyBannerUseCase,
  SetHowToBuyBannerUseCase,
  UpdateHowToBuyPageUseCase,
} from './application/how-to-buy-page.use-cases.js';
import { HOW_TO_BUY_PAGE_REPOSITORY } from './domain/how-to-buy-page.repository.js';
import { DrizzleHowToBuyPageRepository } from './infrastructure/drizzle-how-to-buy-page.repository.js';
import { HowToBuyPageController } from './infrastructure/how-to-buy-page.controller.js';
import {
  GetCatalogPageUseCase,
  RemoveCatalogBannerUseCase,
  SetCatalogBannerUseCase,
  UpdateCatalogPageUseCase,
} from './application/catalog-page.use-cases.js';
import { CATALOG_PAGE_REPOSITORY } from './domain/catalog-page.repository.js';
import { DrizzleCatalogPageRepository } from './infrastructure/drizzle-catalog-page.repository.js';
import { CatalogPageController } from './infrastructure/catalog-page.controller.js';
import {
  GetFaqPageUseCase,
  RemoveFaqBannerUseCase,
  SetFaqBannerUseCase,
  UpdateFaqPageUseCase,
} from './application/faq-page.use-cases.js';
import { FAQ_PAGE_REPOSITORY } from './domain/faq-page.repository.js';
import { DrizzleFaqPageRepository } from './infrastructure/drizzle-faq-page.repository.js';
import { FaqPageController } from './infrastructure/faq-page.controller.js';

/**
 * Editable content of the website (trebol-web), by section.
 * Home: hero (slide carousel), product lines (grid of 4 cards), Our Origin, certifications and How to buy.
 * Contact Us: banner, sales team (with photos) and hours.
 * Our Farm: texts, images and videos of the whole page. Quality: texts and images of the whole page.
 * How to Buy: texts and banner image of the whole page. FAQ: banner, sections with their questions, closing.
 * Legal: privacy policy and terms of use.
 */
@Module({
  imports: [MediaStorageModule],
  controllers: [
    HeroSlidesController,
    ProductLinesController,
    OriginSectionController,
    CertificationsSectionController,
    HowToBuySectionController,
    ContactPageController,
    FarmPageController,
    QualityPageController,
    HowToBuyPageController,
    CatalogPageController,
    FaqPageController,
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

    { provide: CONTACT_PAGE_REPOSITORY, useClass: DrizzleContactPageRepository },
    GetContactPageUseCase,
    UpdateContactPageUseCase,
    SetContactBannerImageUseCase,
    RemoveContactBannerImageUseCase,
    SetSalesPersonPhotoUseCase,
    RemoveSalesPersonPhotoUseCase,

    { provide: FARM_PAGE_REPOSITORY, useClass: DrizzleFarmPageRepository },
    GetFarmPageUseCase,
    UpdateFarmPageUseCase,
    SetFarmImageUseCase,
    RemoveFarmImageUseCase,
    SetFarmVideoThumbnailUseCase,
    RemoveFarmVideoThumbnailUseCase,

    { provide: QUALITY_PAGE_REPOSITORY, useClass: DrizzleQualityPageRepository },
    GetQualityPageUseCase,
    UpdateQualityPageUseCase,
    SetQualityImageUseCase,
    RemoveQualityImageUseCase,

    { provide: HOW_TO_BUY_PAGE_REPOSITORY, useClass: DrizzleHowToBuyPageRepository },
    GetHowToBuyPageUseCase,
    UpdateHowToBuyPageUseCase,
    SetHowToBuyBannerUseCase,
    RemoveHowToBuyBannerUseCase,

    { provide: CATALOG_PAGE_REPOSITORY, useClass: DrizzleCatalogPageRepository },
    GetCatalogPageUseCase,
    UpdateCatalogPageUseCase,
    SetCatalogBannerUseCase,
    RemoveCatalogBannerUseCase,

    { provide: FAQ_PAGE_REPOSITORY, useClass: DrizzleFaqPageRepository },
    GetFaqPageUseCase,
    UpdateFaqPageUseCase,
    SetFaqBannerUseCase,
    RemoveFaqBannerUseCase,
  ],
})
export class SiteContentModule {}

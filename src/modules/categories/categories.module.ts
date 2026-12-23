import { Module } from '@nestjs/common';
import {
  CreateCategoryUseCase,
  CreateSectionUseCase,
  DeleteCategoryUseCase,
  DeleteSectionUseCase,
  ListCategoriesUseCase,
  ListPublishedCategoriesUseCase,
  ListSectionsUseCase,
  RenameSectionUseCase,
  ReorderCategoriesUseCase,
  ReorderSectionsUseCase,
  SetCategoryActiveUseCase,
  UpdateCategoryUseCase,
} from './application/categories.use-cases.js';
import { CATEGORY_REPOSITORY } from './domain/category.repository.js';
import {
  CategoriesController,
  CategorySectionsController,
} from './infrastructure/categories.controller.js';
import { DrizzleCategoryRepository } from './infrastructure/drizzle-category.repository.js';

/** Product categories and the site menu sections that group them; assigned from the product editor. */
@Module({
  controllers: [CategoriesController, CategorySectionsController],
  providers: [
    { provide: CATEGORY_REPOSITORY, useClass: DrizzleCategoryRepository },
    ListCategoriesUseCase,
    ListPublishedCategoriesUseCase,
    CreateCategoryUseCase,
    UpdateCategoryUseCase,
    SetCategoryActiveUseCase,
    DeleteCategoryUseCase,
    ReorderCategoriesUseCase,
    ListSectionsUseCase,
    CreateSectionUseCase,
    RenameSectionUseCase,
    DeleteSectionUseCase,
    ReorderSectionsUseCase,
  ],
})
export class CategoriesModule {}

import { Module } from '@nestjs/common';
import {
  CreateCategoryUseCase,
  DeleteCategoryUseCase,
  ListCategoriesUseCase,
  ListPublishedCategoriesUseCase,
  RenameCategoryUseCase,
  SetCategoryActiveUseCase,
} from './application/categories.use-cases.js';
import { CATEGORY_REPOSITORY } from './domain/category.repository.js';
import { CategoriesController } from './infrastructure/categories.controller.js';
import { DrizzleCategoryRepository } from './infrastructure/drizzle-category.repository.js';

/** Categorías de productos: se crean aquí y se asignan desde el editor de productos. */
@Module({
  controllers: [CategoriesController],
  providers: [
    { provide: CATEGORY_REPOSITORY, useClass: DrizzleCategoryRepository },
    ListCategoriesUseCase,
    ListPublishedCategoriesUseCase,
    CreateCategoryUseCase,
    RenameCategoryUseCase,
    SetCategoryActiveUseCase,
    DeleteCategoryUseCase,
  ],
})
export class CategoriesModule {}

import { Inject, Injectable } from '@nestjs/common';
import { NotFoundError } from '../../../shared/domain/domain.error.js';
import {
  assertCanDeleteCategory,
  normalizeCategoryName,
  type Category,
} from '../domain/category.js';
import {
  CATEGORY_REPOSITORY,
  type CategoryRepository,
} from '../domain/category.repository.js';

export interface CategoryView {
  id: string;
  name: string;
  isActive: boolean;
  productCount: number;
  updatedAt: Date;
}

const notFound = () => new NotFoundError('La categoría no existe o ya fue borrada');

const toView = (c: Category): CategoryView => ({
  id: c.id,
  name: c.name,
  isActive: c.isActive,
  productCount: c.productCount,
  updatedAt: c.updatedAt,
});

abstract class CategoryUseCase {
  constructor(@Inject(CATEGORY_REPOSITORY) protected readonly categories: CategoryRepository) {}
}

@Injectable()
export class ListCategoriesUseCase extends CategoryUseCase {
  async execute(): Promise<CategoryView[]> {
    return (await this.categories.list()).map(toView);
  }
}

/** Lo que ve el sitio público: solo el nombre de las activas. */
export interface PublishedCategory {
  id: string;
  name: string;
}

/** Categorías activas, por nombre, para el menú "Products" del sitio. */
@Injectable()
export class ListPublishedCategoriesUseCase extends CategoryUseCase {
  async execute(): Promise<PublishedCategory[]> {
    return (await this.categories.list()).filter((c) => c.isActive).map((c) => ({ id: c.id, name: c.name }));
  }
}

@Injectable()
export class CreateCategoryUseCase extends CategoryUseCase {
  async execute(name: string): Promise<CategoryView> {
    return toView(await this.categories.create(normalizeCategoryName(name)));
  }
}

@Injectable()
export class RenameCategoryUseCase extends CategoryUseCase {
  async execute(id: string, name: string): Promise<CategoryView> {
    const saved = await this.categories.rename(id, normalizeCategoryName(name));
    if (!saved) throw notFound();
    return toView(saved);
  }
}

@Injectable()
export class SetCategoryActiveUseCase extends CategoryUseCase {
  async execute(id: string, isActive: boolean): Promise<CategoryView> {
    const saved = await this.categories.setActive(id, isActive);
    if (!saved) throw notFound();
    return toView(saved);
  }
}

@Injectable()
export class DeleteCategoryUseCase extends CategoryUseCase {
  async execute(id: string): Promise<void> {
    const category = await this.categories.findById(id);
    if (!category) throw notFound();
    assertCanDeleteCategory(category);
    // Si alguien la asignó justo ahora, el repositorio también lo rechaza (clave foránea).
    if (!(await this.categories.delete(id))) throw notFound();
  }
}

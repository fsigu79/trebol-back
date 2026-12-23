import { Inject, Injectable } from '@nestjs/common';
import { NotFoundError } from '../../../shared/domain/domain.error.js';
import {
  assertCanDeleteCategory,
  assertSameIds,
  normalizeCategoryName,
  sectionNotFound,
  type Category,
  type CategorySection,
} from '../domain/category.js';
import {
  CATEGORY_REPOSITORY,
  type CategoryRepository,
} from '../domain/category.repository.js';

export interface CategoryView {
  id: string;
  name: string;
  isActive: boolean;
  sectionId: string | null;
  position: number;
  productCount: number;
  updatedAt: Date;
}

export interface SectionView {
  id: string;
  name: string;
  position: number;
  categoryCount: number;
  updatedAt: Date;
}

export interface CategoryInput {
  name: string;
  sectionId?: string | null;
}

const notFound = () => new NotFoundError('The category does not exist or was already deleted');

const toView = (c: Category): CategoryView => ({
  id: c.id,
  name: c.name,
  isActive: c.isActive,
  sectionId: c.sectionId,
  position: c.position,
  productCount: c.productCount,
  updatedAt: c.updatedAt,
});

const toSectionView = (s: CategorySection): SectionView => ({
  id: s.id,
  name: s.name,
  position: s.position,
  categoryCount: s.categoryCount,
  updatedAt: s.updatedAt,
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

/** What the public site sees: only the name of active ones. */
export interface PublishedCategory {
  id: string;
  name: string;
  /** Its menu section, or null if it isn't in the menu. */
  sectionId: string | null;
}

/** A section of the site's "Products" menu with its active categories, in order. */
export interface PublishedSection {
  id: string;
  name: string;
  categories: { id: string; name: string }[];
}

export interface PublishedCatalogMenu {
  /** Every active category, by name (with its section, if any). */
  categories: PublishedCategory[];
  /** Sections with at least one active category, in menu order. */
  sections: PublishedSection[];
}

/** Active categories and the menu sections that group them, for the site. */
@Injectable()
export class ListPublishedCategoriesUseCase extends CategoryUseCase {
  async execute(): Promise<PublishedCatalogMenu> {
    const [all, sections] = await Promise.all([this.categories.list(), this.categories.listSections()]);
    const active = all.filter((c) => c.isActive);
    return {
      categories: [...active]
        .sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()))
        .map((c) => ({ id: c.id, name: c.name, sectionId: c.sectionId })),
      sections: sections
        .map((s) => ({
          id: s.id,
          name: s.name,
          // `list()` already comes in position order within each section.
          categories: active.filter((c) => c.sectionId === s.id).map((c) => ({ id: c.id, name: c.name })),
        }))
        .filter((s) => s.categories.length > 0),
    };
  }
}

@Injectable()
export class CreateCategoryUseCase extends CategoryUseCase {
  async execute(input: CategoryInput): Promise<CategoryView> {
    return toView(await this.categories.create(normalizeCategoryName(input.name), input.sectionId ?? null));
  }
}

/** Renames it and, if `sectionId` comes, moves it to that section (null: out of the menu). */
@Injectable()
export class UpdateCategoryUseCase extends CategoryUseCase {
  async execute(id: string, input: CategoryInput): Promise<CategoryView> {
    const current = await this.categories.findById(id);
    if (!current) throw notFound();
    const saved = await this.categories.update(id, {
      name: normalizeCategoryName(input.name),
      sectionId: input.sectionId === undefined ? current.sectionId : input.sectionId,
    });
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
    // If someone assigned it just now, the repository rejects it too (foreign key).
    if (!(await this.categories.delete(id))) throw notFound();
  }
}

/** New order of the categories of a section (or of those without one): returns them all. */
@Injectable()
export class ReorderCategoriesUseCase extends CategoryUseCase {
  async execute(sectionId: string | null, ids: string[]): Promise<CategoryView[]> {
    if (sectionId && !(await this.categories.findSectionById(sectionId))) throw sectionNotFound();
    const current = (await this.categories.list()).filter((c) => c.sectionId === sectionId).map((c) => c.id);
    assertSameIds(current, ids, 'category of the section');
    await this.categories.reorder(sectionId, ids);
    return (await this.categories.list()).map(toView);
  }
}

// ---- Menu sections ----

@Injectable()
export class ListSectionsUseCase extends CategoryUseCase {
  async execute(): Promise<SectionView[]> {
    return (await this.categories.listSections()).map(toSectionView);
  }
}

@Injectable()
export class CreateSectionUseCase extends CategoryUseCase {
  async execute(name: string): Promise<SectionView> {
    return toSectionView(await this.categories.createSection(normalizeCategoryName(name)));
  }
}

@Injectable()
export class RenameSectionUseCase extends CategoryUseCase {
  async execute(id: string, name: string): Promise<SectionView> {
    const saved = await this.categories.renameSection(id, normalizeCategoryName(name));
    if (!saved) throw sectionNotFound();
    return toSectionView(saved);
  }
}

/** Its categories (and their products) stay, without a section: they leave the site menu. */
@Injectable()
export class DeleteSectionUseCase extends CategoryUseCase {
  async execute(id: string): Promise<void> {
    if (!(await this.categories.deleteSection(id))) throw sectionNotFound();
  }
}

@Injectable()
export class ReorderSectionsUseCase extends CategoryUseCase {
  async execute(ids: string[]): Promise<SectionView[]> {
    const current = (await this.categories.listSections()).map((s) => s.id);
    assertSameIds(current, ids, 'section');
    await this.categories.reorderSections(ids);
    return (await this.categories.listSections()).map(toSectionView);
  }
}

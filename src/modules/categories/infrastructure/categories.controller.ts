import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Put } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePermission } from '../../auth/infrastructure/require-permission.decorator.js';
import { PERMISSIONS } from '../../permissions/domain/permission-catalog.js';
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
} from '../application/categories.use-cases.js';
import {
  categoryActiveSchema,
  categoryIdSchema,
  categoryOrderSchema,
  categorySchema,
  sectionIdSchema,
  sectionOrderSchema,
  sectionSchema,
  type CategoryActiveBody,
  type CategoryBody,
  type CategoryOrderBody,
  type SectionBody,
  type SectionOrderBody,
} from './categories.schemas.js';

/** Product categories: GET /categories/published is public (trebol-web); the rest is for the admin. */
@ApiTags('Categories')
@Controller('categories')
export class CategoriesController {
  constructor(
    private readonly published: ListPublishedCategoriesUseCase,
    private readonly listAll: ListCategoriesUseCase,
    private readonly createCategory: CreateCategoryUseCase,
    private readonly updateCategory: UpdateCategoryUseCase,
    private readonly reorderCategories: ReorderCategoriesUseCase,
    private readonly setCategoryActive: SetCategoryActiveUseCase,
    private readonly deleteCategory: DeleteCategoryUseCase,
  ) {}

  @ApiOperation({ summary: 'Active categories and the menu sections that group them, for the site (public)' })
  @Public()
  @Get('published')
  listPublished() {
    return this.published.execute();
  }

  @ApiOperation({ summary: 'All categories, by section and order, with how many products use each one' })
  @ApiCookieAuth()
  // Product editors need it too, for the category dropdown.
  @RequirePermission(PERMISSIONS.CATEGORIES_READ, PERMISSIONS.PRODUCTS_READ)
  @Get()
  list() {
    return this.listAll.execute();
  }

  @ApiOperation({ summary: 'Creates a category (unique name), at the end of its section' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.CATEGORIES_CREATE)
  @Post()
  create(@Body({ schema: categorySchema }) body: CategoryBody) {
    return this.createCategory.execute(body);
  }

  @ApiOperation({ summary: 'New order of the categories of a section (or of those without one)' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.CATEGORIES_UPDATE)
  @Put('order')
  reorder(@Body({ schema: categoryOrderSchema }) body: CategoryOrderBody) {
    return this.reorderCategories.execute(body.sectionId, body.ids);
  }

  @ApiOperation({ summary: 'Renames a category and moves it to another section (sectionId)' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.CATEGORIES_UPDATE)
  @Put(':id')
  update(
    @Param('id', { schema: categoryIdSchema }) id: string,
    @Body({ schema: categorySchema }) body: CategoryBody,
  ) {
    return this.updateCategory.execute(id, body);
  }

  @ApiOperation({ summary: 'Activates or deactivates a category (products keep it)' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.CATEGORIES_UPDATE)
  @Patch(':id/active')
  setActive(
    @Param('id', { schema: categoryIdSchema }) id: string,
    @Body({ schema: categoryActiveSchema }) body: CategoryActiveBody,
  ) {
    return this.setCategoryActive.execute(id, body.isActive);
  }

  @ApiOperation({ summary: 'Deletes a category no product uses (otherwise 409)' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.CATEGORIES_DELETE)
  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', { schema: categoryIdSchema }) id: string) {
    await this.deleteCategory.execute(id);
  }
}

/** Sections of the site's "Products" menu (Roses, Flowers…). Managed with the categories permissions. */
@ApiTags('Categories')
@ApiCookieAuth()
@Controller('category-sections')
export class CategorySectionsController {
  constructor(
    private readonly listAll: ListSectionsUseCase,
    private readonly createSection: CreateSectionUseCase,
    private readonly renameSection: RenameSectionUseCase,
    private readonly deleteSection: DeleteSectionUseCase,
    private readonly reorderSections: ReorderSectionsUseCase,
  ) {}

  @ApiOperation({ summary: 'Menu sections, in order, with how many categories each groups' })
  @RequirePermission(PERMISSIONS.CATEGORIES_READ, PERMISSIONS.PRODUCTS_READ)
  @Get()
  list() {
    return this.listAll.execute();
  }

  @ApiOperation({ summary: 'Creates a section (unique name), last in the menu' })
  @RequirePermission(PERMISSIONS.CATEGORIES_CREATE)
  @Post()
  create(@Body({ schema: sectionSchema }) body: SectionBody) {
    return this.createSection.execute(body.name);
  }

  @ApiOperation({ summary: 'New menu order of the sections (all of them)' })
  @RequirePermission(PERMISSIONS.CATEGORIES_UPDATE)
  @Put('order')
  reorder(@Body({ schema: sectionOrderSchema }) body: SectionOrderBody) {
    return this.reorderSections.execute(body.ids);
  }

  @ApiOperation({ summary: 'Renames a section' })
  @RequirePermission(PERMISSIONS.CATEGORIES_UPDATE)
  @Put(':id')
  rename(
    @Param('id', { schema: sectionIdSchema }) id: string,
    @Body({ schema: sectionSchema }) body: SectionBody,
  ) {
    return this.renameSection.execute(id, body.name);
  }

  @ApiOperation({ summary: 'Deletes a section: its categories stay, without one (out of the site menu)' })
  @RequirePermission(PERMISSIONS.CATEGORIES_DELETE)
  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', { schema: sectionIdSchema }) id: string) {
    await this.deleteSection.execute(id);
  }
}

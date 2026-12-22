import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Put } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePermission } from '../../auth/infrastructure/require-permission.decorator.js';
import { PERMISSIONS } from '../../permissions/domain/permission-catalog.js';
import {
  CreateCategoryUseCase,
  DeleteCategoryUseCase,
  ListCategoriesUseCase,
  ListPublishedCategoriesUseCase,
  RenameCategoryUseCase,
  SetCategoryActiveUseCase,
} from '../application/categories.use-cases.js';
import {
  categoryActiveSchema,
  categoryIdSchema,
  categorySchema,
  type CategoryActiveBody,
  type CategoryBody,
} from './categories.schemas.js';

/** Product categories: GET /categories/published is public (trebol-web); the rest is for the admin. */
@ApiTags('Categories')
@Controller('categories')
export class CategoriesController {
  constructor(
    private readonly published: ListPublishedCategoriesUseCase,
    private readonly listAll: ListCategoriesUseCase,
    private readonly createCategory: CreateCategoryUseCase,
    private readonly renameCategory: RenameCategoryUseCase,
    private readonly setCategoryActive: SetCategoryActiveUseCase,
    private readonly deleteCategory: DeleteCategoryUseCase,
  ) {}

  @ApiOperation({ summary: 'Active categories, by name, for the site menu (public)' })
  @Public()
  @Get('published')
  async listPublished() {
    return { categories: await this.published.execute() };
  }

  @ApiOperation({ summary: 'All categories, by name, with how many products use each one' })
  @ApiCookieAuth()
  // Product editors need it too, for the category dropdown.
  @RequirePermission(PERMISSIONS.CATEGORIES_READ, PERMISSIONS.PRODUCTS_READ)
  @Get()
  list() {
    return this.listAll.execute();
  }

  @ApiOperation({ summary: 'Creates a category (the name must be unique)' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.CATEGORIES_CREATE)
  @Post()
  create(@Body({ schema: categorySchema }) body: CategoryBody) {
    return this.createCategory.execute(body.name);
  }

  @ApiOperation({ summary: 'Renames a category' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.CATEGORIES_UPDATE)
  @Put(':id')
  rename(
    @Param('id', { schema: categoryIdSchema }) id: string,
    @Body({ schema: categorySchema }) body: CategoryBody,
  ) {
    return this.renameCategory.execute(id, body.name);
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

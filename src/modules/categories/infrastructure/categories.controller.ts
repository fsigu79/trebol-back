import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Put } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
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

/** Categorías de productos: GET /categories/published es público (trebol-web); el resto, para el admin. */
@ApiTags('Categorías')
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

  @ApiOperation({ summary: 'Categorías activas, por nombre, para el menú del sitio (público)' })
  @Public()
  @Get('published')
  async listPublished() {
    return { categories: await this.published.execute() };
  }

  @ApiOperation({ summary: 'Todas las categorías, por nombre, con cuántos productos usan cada una' })
  @ApiBearerAuth()
  // También la necesita quien edita productos, para el desplegable de categoría.
  @RequirePermission(PERMISSIONS.CATEGORIES_READ)
  @Get()
  list() {
    return this.listAll.execute();
  }

  @ApiOperation({ summary: 'Crea una categoría (el nombre no se puede repetir)' })
  @ApiBearerAuth()
  @RequirePermission(PERMISSIONS.CATEGORIES_CREATE)
  @Post()
  create(@Body({ schema: categorySchema }) body: CategoryBody) {
    return this.createCategory.execute(body.name);
  }

  @ApiOperation({ summary: 'Renombra una categoría' })
  @ApiBearerAuth()
  @RequirePermission(PERMISSIONS.CATEGORIES_UPDATE)
  @Put(':id')
  rename(
    @Param('id', { schema: categoryIdSchema }) id: string,
    @Body({ schema: categorySchema }) body: CategoryBody,
  ) {
    return this.renameCategory.execute(id, body.name);
  }

  @ApiOperation({ summary: 'Activa o desactiva una categoría (los productos la conservan)' })
  @ApiBearerAuth()
  @RequirePermission(PERMISSIONS.CATEGORIES_UPDATE)
  @Patch(':id/active')
  setActive(
    @Param('id', { schema: categoryIdSchema }) id: string,
    @Body({ schema: categoryActiveSchema }) body: CategoryActiveBody,
  ) {
    return this.setCategoryActive.execute(id, body.isActive);
  }

  @ApiOperation({ summary: 'Borra una categoría que ningún producto use (si no, 409)' })
  @ApiBearerAuth()
  @RequirePermission(PERMISSIONS.CATEGORIES_DELETE)
  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', { schema: categoryIdSchema }) id: string) {
    await this.deleteCategory.execute(id);
  }
}

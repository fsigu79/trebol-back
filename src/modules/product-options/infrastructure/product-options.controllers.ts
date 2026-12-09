import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePermission } from '../../auth/infrastructure/require-permission.decorator.js';
import { PERMISSIONS } from '../../permissions/domain/permission-catalog.js';
import {
  BoxTypeUseCases,
  ColorUseCases,
  StemLengthUseCases,
} from '../application/product-options.use-cases.js';
import {
  boxTypeIdSchema,
  boxTypeSchema,
  colorIdSchema,
  colorSchema,
  optionActiveSchema,
  stemLengthIdSchema,
  stemLengthSchema,
  type BoxTypeBody,
  type ColorBody,
  type OptionActiveBody,
  type StemLengthBody,
} from './product-options.schemas.js';

/** Colores en que se ofrecen los productos (admin). */
@ApiTags('Opciones de producto')
@Controller('colors')
export class ColorsController {
  constructor(private readonly colors: ColorUseCases) {}

  @ApiOperation({ summary: 'Todos los colores, por nombre, con cuántos productos usan cada uno' })
  @ApiBearerAuth()
  @RequirePermission(PERMISSIONS.PRODUCT_OPTIONS_READ)
  @Get()
  list() {
    return this.colors.list();
  }

  @ApiOperation({ summary: 'Crea un color (el nombre no se puede repetir)' })
  @ApiBearerAuth()
  @RequirePermission(PERMISSIONS.PRODUCT_OPTIONS_CREATE)
  @Post()
  create(@Body({ schema: colorSchema }) body: ColorBody) {
    return this.colors.create(body);
  }

  @ApiOperation({ summary: 'Edita nombre y código de un color' })
  @ApiBearerAuth()
  @RequirePermission(PERMISSIONS.PRODUCT_OPTIONS_UPDATE)
  @Put(':id')
  update(
    @Param('id', { schema: colorIdSchema }) id: string,
    @Body({ schema: colorSchema }) body: ColorBody,
  ) {
    return this.colors.update(id, body);
  }

  @ApiOperation({ summary: 'Activa o desactiva un color (los productos lo conservan)' })
  @ApiBearerAuth()
  @RequirePermission(PERMISSIONS.PRODUCT_OPTIONS_UPDATE)
  @Patch(':id/active')
  setActive(
    @Param('id', { schema: colorIdSchema }) id: string,
    @Body({ schema: optionActiveSchema }) body: OptionActiveBody,
  ) {
    return this.colors.setActive(id, body.isActive);
  }

  @ApiOperation({ summary: 'Borra un color que ningún producto use (si no, 409)' })
  @ApiBearerAuth()
  @RequirePermission(PERMISSIONS.PRODUCT_OPTIONS_DELETE)
  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', { schema: colorIdSchema }) id: string) {
    await this.colors.remove(id);
  }
}

/** Largos de tallo (admin). */
@ApiTags('Opciones de producto')
@Controller('stem-lengths')
export class StemLengthsController {
  constructor(private readonly stemLengths: StemLengthUseCases) {}

  @ApiOperation({ summary: 'Todos los largos, en orden natural ("40 CM" antes que "100 CM")' })
  @ApiBearerAuth()
  @RequirePermission(PERMISSIONS.PRODUCT_OPTIONS_READ)
  @Get()
  list() {
    return this.stemLengths.list();
  }

  @ApiOperation({ summary: 'Crea un largo de tallo (la medida no se puede repetir)' })
  @ApiBearerAuth()
  @RequirePermission(PERMISSIONS.PRODUCT_OPTIONS_CREATE)
  @Post()
  create(@Body({ schema: stemLengthSchema }) body: StemLengthBody) {
    return this.stemLengths.create(body);
  }

  @ApiOperation({ summary: 'Edita medida y detalle de un largo de tallo' })
  @ApiBearerAuth()
  @RequirePermission(PERMISSIONS.PRODUCT_OPTIONS_UPDATE)
  @Put(':id')
  update(
    @Param('id', { schema: stemLengthIdSchema }) id: string,
    @Body({ schema: stemLengthSchema }) body: StemLengthBody,
  ) {
    return this.stemLengths.update(id, body);
  }

  @ApiOperation({ summary: 'Activa o desactiva un largo de tallo (los productos lo conservan)' })
  @ApiBearerAuth()
  @RequirePermission(PERMISSIONS.PRODUCT_OPTIONS_UPDATE)
  @Patch(':id/active')
  setActive(
    @Param('id', { schema: stemLengthIdSchema }) id: string,
    @Body({ schema: optionActiveSchema }) body: OptionActiveBody,
  ) {
    return this.stemLengths.setActive(id, body.isActive);
  }

  @ApiOperation({ summary: 'Borra un largo de tallo que ningún producto use (si no, 409)' })
  @ApiBearerAuth()
  @RequirePermission(PERMISSIONS.PRODUCT_OPTIONS_DELETE)
  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', { schema: stemLengthIdSchema }) id: string) {
    await this.stemLengths.remove(id);
  }
}

/** Tipos de caja (admin). */
@ApiTags('Opciones de producto')
@Controller('box-types')
export class BoxTypesController {
  constructor(private readonly boxTypes: BoxTypeUseCases) {}

  @ApiOperation({ summary: 'Todos los tipos de caja, por nombre, con cuántos productos usan cada uno' })
  @ApiBearerAuth()
  @RequirePermission(PERMISSIONS.PRODUCT_OPTIONS_READ)
  @Get()
  list() {
    return this.boxTypes.list();
  }

  @ApiOperation({ summary: 'Crea un tipo de caja (el nombre no se puede repetir)' })
  @ApiBearerAuth()
  @RequirePermission(PERMISSIONS.PRODUCT_OPTIONS_CREATE)
  @Post()
  create(@Body({ schema: boxTypeSchema }) body: BoxTypeBody) {
    return this.boxTypes.create(body);
  }

  @ApiOperation({ summary: 'Edita nombre y detalle de un tipo de caja' })
  @ApiBearerAuth()
  @RequirePermission(PERMISSIONS.PRODUCT_OPTIONS_UPDATE)
  @Put(':id')
  update(
    @Param('id', { schema: boxTypeIdSchema }) id: string,
    @Body({ schema: boxTypeSchema }) body: BoxTypeBody,
  ) {
    return this.boxTypes.update(id, body);
  }

  @ApiOperation({ summary: 'Activa o desactiva un tipo de caja (los productos lo conservan)' })
  @ApiBearerAuth()
  @RequirePermission(PERMISSIONS.PRODUCT_OPTIONS_UPDATE)
  @Patch(':id/active')
  setActive(
    @Param('id', { schema: boxTypeIdSchema }) id: string,
    @Body({ schema: optionActiveSchema }) body: OptionActiveBody,
  ) {
    return this.boxTypes.setActive(id, body.isActive);
  }

  @ApiOperation({ summary: 'Borra un tipo de caja que ningún producto use (si no, 409)' })
  @ApiBearerAuth()
  @RequirePermission(PERMISSIONS.PRODUCT_OPTIONS_DELETE)
  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', { schema: boxTypeIdSchema }) id: string) {
    await this.boxTypes.remove(id);
  }
}

import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Put } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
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

/** Colors products are offered in (admin). */
@ApiTags('Product options')
@Controller('colors')
export class ColorsController {
  constructor(private readonly colors: ColorUseCases) {}

  @ApiOperation({ summary: 'All colors, by name, with how many products use each one' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.PRODUCT_OPTIONS_READ)
  @Get()
  list() {
    return this.colors.list();
  }

  @ApiOperation({ summary: 'Creates a color (the name must be unique)' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.PRODUCT_OPTIONS_CREATE)
  @Post()
  create(@Body({ schema: colorSchema }) body: ColorBody) {
    return this.colors.create(body);
  }

  @ApiOperation({ summary: 'Edits a color\'s name and code' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.PRODUCT_OPTIONS_UPDATE)
  @Put(':id')
  update(
    @Param('id', { schema: colorIdSchema }) id: string,
    @Body({ schema: colorSchema }) body: ColorBody,
  ) {
    return this.colors.update(id, body);
  }

  @ApiOperation({ summary: 'Activates or deactivates a color (products keep it)' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.PRODUCT_OPTIONS_UPDATE)
  @Patch(':id/active')
  setActive(
    @Param('id', { schema: colorIdSchema }) id: string,
    @Body({ schema: optionActiveSchema }) body: OptionActiveBody,
  ) {
    return this.colors.setActive(id, body.isActive);
  }

  @ApiOperation({ summary: 'Deletes a color no product uses (otherwise 409)' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.PRODUCT_OPTIONS_DELETE)
  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', { schema: colorIdSchema }) id: string) {
    await this.colors.remove(id);
  }
}

/** Stem lengths (admin). */
@ApiTags('Product options')
@Controller('stem-lengths')
export class StemLengthsController {
  constructor(private readonly stemLengths: StemLengthUseCases) {}

  @ApiOperation({ summary: 'All stem lengths, in natural order ("40 CM" before "100 CM")' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.PRODUCT_OPTIONS_READ)
  @Get()
  list() {
    return this.stemLengths.list();
  }

  @ApiOperation({ summary: 'Creates a stem length (the length must be unique)' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.PRODUCT_OPTIONS_CREATE)
  @Post()
  create(@Body({ schema: stemLengthSchema }) body: StemLengthBody) {
    return this.stemLengths.create(body);
  }

  @ApiOperation({ summary: 'Edits a stem length\'s length and detail' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.PRODUCT_OPTIONS_UPDATE)
  @Put(':id')
  update(
    @Param('id', { schema: stemLengthIdSchema }) id: string,
    @Body({ schema: stemLengthSchema }) body: StemLengthBody,
  ) {
    return this.stemLengths.update(id, body);
  }

  @ApiOperation({ summary: 'Activates or deactivates a stem length (products keep it)' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.PRODUCT_OPTIONS_UPDATE)
  @Patch(':id/active')
  setActive(
    @Param('id', { schema: stemLengthIdSchema }) id: string,
    @Body({ schema: optionActiveSchema }) body: OptionActiveBody,
  ) {
    return this.stemLengths.setActive(id, body.isActive);
  }

  @ApiOperation({ summary: 'Deletes a stem length no product uses (otherwise 409)' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.PRODUCT_OPTIONS_DELETE)
  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', { schema: stemLengthIdSchema }) id: string) {
    await this.stemLengths.remove(id);
  }
}

/** Box types (admin). */
@ApiTags('Product options')
@Controller('box-types')
export class BoxTypesController {
  constructor(private readonly boxTypes: BoxTypeUseCases) {}

  @ApiOperation({ summary: 'All box types, by name, with how many products use each one' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.PRODUCT_OPTIONS_READ)
  @Get()
  list() {
    return this.boxTypes.list();
  }

  @ApiOperation({ summary: 'Creates a box type (the name must be unique)' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.PRODUCT_OPTIONS_CREATE)
  @Post()
  create(@Body({ schema: boxTypeSchema }) body: BoxTypeBody) {
    return this.boxTypes.create(body);
  }

  @ApiOperation({ summary: 'Edits a box type\'s name and detail' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.PRODUCT_OPTIONS_UPDATE)
  @Put(':id')
  update(
    @Param('id', { schema: boxTypeIdSchema }) id: string,
    @Body({ schema: boxTypeSchema }) body: BoxTypeBody,
  ) {
    return this.boxTypes.update(id, body);
  }

  @ApiOperation({ summary: 'Activates or deactivates a box type (products keep it)' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.PRODUCT_OPTIONS_UPDATE)
  @Patch(':id/active')
  setActive(
    @Param('id', { schema: boxTypeIdSchema }) id: string,
    @Body({ schema: optionActiveSchema }) body: OptionActiveBody,
  ) {
    return this.boxTypes.setActive(id, body.isActive);
  }

  @ApiOperation({ summary: 'Deletes a box type no product uses (otherwise 409)' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.PRODUCT_OPTIONS_DELETE)
  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', { schema: boxTypeIdSchema }) id: string) {
    await this.boxTypes.remove(id);
  }
}

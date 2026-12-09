import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { FileInterceptor } from '@nestjs/platform-express';
import { uploadToDisk, type StoredUpload } from '@nestjs/storage';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import {
  IMAGE_CONTENT_TYPES,
  MEDIA_DISK,
} from '../../../shared/infrastructure/storage/media-storage.module.js';
import { RequirePermission } from '../../auth/infrastructure/require-permission.decorator.js';
import { PERMISSIONS } from '../../permissions/domain/permission-catalog.js';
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
} from '../application/product-lines.use-cases.js';
import {
  MAX_HERO_IMAGE_BYTES,
  lineIdSchema,
  productLineSchema,
  productLinesHeaderSchema,
  reorderProductLinesSchema,
  type ProductLineBody,
  type ProductLinesHeaderBody,
  type ReorderProductLinesBody,
} from './site-content.schemas.js';

/** "Explore Our Product Lines" del home: GET público para trebol-web; el resto, para el admin. */
@ApiTags('Sitio web · Home')
@Controller('site/home/product-lines')
export class ProductLinesController {
  constructor(
    private readonly published: GetPublishedProductLinesUseCase,
    private readonly getHeader: GetProductLinesHeaderUseCase,
    private readonly updateHeader: UpdateProductLinesHeaderUseCase,
    private readonly listAll: ListProductLinesUseCase,
    private readonly getOne: GetProductLineUseCase,
    private readonly createLine: CreateProductLineUseCase,
    private readonly updateLine: UpdateProductLineUseCase,
    private readonly deleteLine: DeleteProductLineUseCase,
    private readonly setImage: SetProductLineImageUseCase,
    private readonly removeImage: RemoveProductLineImageUseCase,
    private readonly reorderLines: ReorderProductLinesUseCase,
  ) {}

  @ApiOperation({ summary: 'Título, descripción y líneas activas en orden (público: trebol-web)' })
  @Public()
  @Get()
  get() {
    return this.published.execute();
  }

  @ApiOperation({ summary: 'Título y descripción de la sección' })
  @ApiBearerAuth()
  @RequirePermission(PERMISSIONS.SITE_CONTENT_UPDATE)
  @Get('header')
  header() {
    return this.getHeader.execute();
  }

  @ApiOperation({ summary: 'Edita el título y la descripción de la sección' })
  @ApiBearerAuth()
  @RequirePermission(PERMISSIONS.SITE_CONTENT_UPDATE)
  @Put('header')
  saveHeader(@Body({ schema: productLinesHeaderSchema }) body: ProductLinesHeaderBody) {
    return this.updateHeader.execute(body);
  }

  @ApiOperation({ summary: 'Todas las líneas, activas e inactivas, en orden' })
  @ApiBearerAuth()
  @RequirePermission(PERMISSIONS.SITE_CONTENT_UPDATE)
  @Get('lines')
  list() {
    return this.listAll.execute();
  }

  @ApiOperation({ summary: 'Una línea' })
  @ApiBearerAuth()
  @RequirePermission(PERMISSIONS.SITE_CONTENT_UPDATE)
  @Get('lines/:id')
  one(@Param('id', { schema: lineIdSchema }) id: string) {
    return this.getOne.execute(id);
  }

  @ApiOperation({ summary: 'Crea una línea al final de la grilla (máx. 4, sin imagen)' })
  @ApiBearerAuth()
  @RequirePermission(PERMISSIONS.SITE_CONTENT_UPDATE)
  @Post('lines')
  create(@Body({ schema: productLineSchema }) body: ProductLineBody) {
    return this.createLine.execute(body);
  }

  @ApiOperation({ summary: 'Edita nombre, enlace y si está activa' })
  @ApiBearerAuth()
  @RequirePermission(PERMISSIONS.SITE_CONTENT_UPDATE)
  @Put('lines/:id')
  update(
    @Param('id', { schema: lineIdSchema }) id: string,
    @Body({ schema: productLineSchema }) body: ProductLineBody,
  ) {
    return this.updateLine.execute(id, body);
  }

  @ApiOperation({ summary: 'Borra la línea y su imagen' })
  @ApiBearerAuth()
  @RequirePermission(PERMISSIONS.SITE_CONTENT_UPDATE)
  @Delete('lines/:id')
  @HttpCode(204)
  async remove(@Param('id', { schema: lineIdSchema }) id: string) {
    await this.deleteLine.execute(id);
  }

  @ApiOperation({ summary: 'Cambia el orden: ids de todas las líneas, de la primera a la última' })
  @ApiBearerAuth()
  @RequirePermission(PERMISSIONS.SITE_CONTENT_UPDATE)
  @Put('order')
  reorder(@Body({ schema: reorderProductLinesSchema }) body: ReorderProductLinesBody) {
    return this.reorderLines.execute(body.ids);
  }

  @ApiOperation({ summary: 'Sube la imagen de la línea (JPEG, PNG, WebP o AVIF, máx. 5 MB)' })
  @ApiBearerAuth()
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['image'],
      properties: { image: { type: 'string', format: 'binary' } },
    },
  })
  @RequirePermission(PERMISSIONS.SITE_CONTENT_UPDATE)
  @Post('lines/:id/image')
  @HttpCode(200)
  // Los guards corren antes que el interceptor: sin permiso no se escribe ningún archivo.
  @UseInterceptors(
    FileInterceptor('image', {
      storage: uploadToDisk({
        disk: MEDIA_DISK,
        contentTypes: IMAGE_CONTENT_TYPES, // tipo detectado por los bytes; otro => 415
        key: (file) => `site/home/product-lines/${randomUUID()}${file.extension}`,
      }),
      limits: { fileSize: MAX_HERO_IMAGE_BYTES, files: 1 }, // más grande => 413
    }),
  )
  uploadImage(
    @Param('id', { schema: lineIdSchema }) id: string,
    @UploadedFile() file: StoredUpload | undefined,
  ) {
    if (!file) throw new BadRequestException('Falta el archivo en el campo "image"');
    return this.setImage.execute(id, file.key);
  }

  @ApiOperation({ summary: 'Quita la imagen de la línea' })
  @ApiBearerAuth()
  @RequirePermission(PERMISSIONS.SITE_CONTENT_UPDATE)
  @Delete('lines/:id/image')
  deleteImage(@Param('id', { schema: lineIdSchema }) id: string) {
    return this.removeImage.execute(id);
  }
}

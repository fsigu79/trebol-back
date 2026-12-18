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
  ApiCookieAuth,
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

/** Home "Explore Our Product Lines": public GET for trebol-web; the rest is for the admin. */
@ApiTags('Website · Home')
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

  @ApiOperation({ summary: 'Title, description and active lines in order (public: trebol-web)' })
  @Public()
  @Get()
  get() {
    return this.published.execute();
  }

  @ApiOperation({ summary: 'Section title and description' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.SITE_CONTENT_UPDATE)
  @Get('header')
  header() {
    return this.getHeader.execute();
  }

  @ApiOperation({ summary: 'Edits the section title and description' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.SITE_CONTENT_UPDATE)
  @Put('header')
  saveHeader(@Body({ schema: productLinesHeaderSchema }) body: ProductLinesHeaderBody) {
    return this.updateHeader.execute(body);
  }

  @ApiOperation({ summary: 'All lines, active and inactive, in order' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.SITE_CONTENT_UPDATE)
  @Get('lines')
  list() {
    return this.listAll.execute();
  }

  @ApiOperation({ summary: 'A product line' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.SITE_CONTENT_UPDATE)
  @Get('lines/:id')
  one(@Param('id', { schema: lineIdSchema }) id: string) {
    return this.getOne.execute(id);
  }

  @ApiOperation({ summary: 'Creates a line at the end of the grid (max. 4, without an image)' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.SITE_CONTENT_UPDATE)
  @Post('lines')
  create(@Body({ schema: productLineSchema }) body: ProductLineBody) {
    return this.createLine.execute(body);
  }

  @ApiOperation({ summary: 'Edits name, link and whether it is active' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.SITE_CONTENT_UPDATE)
  @Put('lines/:id')
  update(
    @Param('id', { schema: lineIdSchema }) id: string,
    @Body({ schema: productLineSchema }) body: ProductLineBody,
  ) {
    return this.updateLine.execute(id, body);
  }

  @ApiOperation({ summary: 'Deletes the line and its image' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.SITE_CONTENT_UPDATE)
  @Delete('lines/:id')
  @HttpCode(204)
  async remove(@Param('id', { schema: lineIdSchema }) id: string) {
    await this.deleteLine.execute(id);
  }

  @ApiOperation({ summary: 'Changes the order: ids of every line, first to last' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.SITE_CONTENT_UPDATE)
  @Put('order')
  reorder(@Body({ schema: reorderProductLinesSchema }) body: ReorderProductLinesBody) {
    return this.reorderLines.execute(body.ids);
  }

  @ApiOperation({ summary: 'Uploads the line image (JPEG, PNG, WebP or AVIF, max. 20 MB)' })
  @ApiCookieAuth()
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
  // Guards run before the interceptor: without permission no file is written.
  @UseInterceptors(
    FileInterceptor('image', {
      storage: uploadToDisk({
        disk: MEDIA_DISK,
        contentTypes: IMAGE_CONTENT_TYPES, // type detected from the bytes; any other => 415
        key: (file) => `site/home/product-lines/${randomUUID()}${file.extension}`,
      }),
      limits: { fileSize: MAX_HERO_IMAGE_BYTES, files: 1 }, // larger => 413
    }),
  )
  uploadImage(
    @Param('id', { schema: lineIdSchema }) id: string,
    @UploadedFile() file: StoredUpload | undefined,
  ) {
    if (!file) throw new BadRequestException('Missing file in the "image" field');
    return this.setImage.execute(id, file.key);
  }

  @ApiOperation({ summary: 'Removes the line image' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.SITE_CONTENT_UPDATE)
  @Delete('lines/:id/image')
  deleteImage(@Param('id', { schema: lineIdSchema }) id: string) {
    return this.removeImage.execute(id);
  }
}

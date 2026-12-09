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
  CreateHeroSlideUseCase,
  DeleteHeroSlideUseCase,
  GetHeroSlideUseCase,
  ListHeroSlidesUseCase,
  ListPublishedHeroSlidesUseCase,
  RemoveHeroSlideImageUseCase,
  ReorderHeroSlidesUseCase,
  SetHeroSlideImageUseCase,
  UpdateHeroSlideUseCase,
} from '../application/hero-slides.use-cases.js';
import {
  MAX_HERO_IMAGE_BYTES,
  heroSlideSchema,
  reorderHeroSlidesSchema,
  slideIdSchema,
  type HeroSlideBody,
  type ReorderHeroSlidesBody,
} from './site-content.schemas.js';

/** Hero (carrusel) del home: GET público para trebol-web; el resto, para el admin. */
@ApiTags('Sitio web · Home')
@Controller('site/home/hero')
export class HeroSlidesController {
  constructor(
    private readonly listPublished: ListPublishedHeroSlidesUseCase,
    private readonly listAll: ListHeroSlidesUseCase,
    private readonly getOne: GetHeroSlideUseCase,
    private readonly createSlide: CreateHeroSlideUseCase,
    private readonly updateSlide: UpdateHeroSlideUseCase,
    private readonly deleteSlide: DeleteHeroSlideUseCase,
    private readonly setImage: SetHeroSlideImageUseCase,
    private readonly removeImage: RemoveHeroSlideImageUseCase,
    private readonly reorderSlides: ReorderHeroSlidesUseCase,
  ) {}

  @ApiOperation({ summary: 'Slides activos, en orden (público: lo consume trebol-web)' })
  @Public()
  @Get()
  async published() {
    return { slides: await this.listPublished.execute() };
  }

  @ApiOperation({ summary: 'Todos los slides, activos e inactivos, en orden' })
  @ApiBearerAuth()
  @RequirePermission(PERMISSIONS.SITE_CONTENT_UPDATE)
  @Get('slides')
  list() {
    return this.listAll.execute();
  }

  @ApiOperation({ summary: 'Un slide' })
  @ApiBearerAuth()
  @RequirePermission(PERMISSIONS.SITE_CONTENT_UPDATE)
  @Get('slides/:id')
  get(@Param('id', { schema: slideIdSchema }) id: string) {
    return this.getOne.execute(id);
  }

  @ApiOperation({ summary: 'Crea un slide al final del carrusel (sin imagen)' })
  @ApiBearerAuth()
  @RequirePermission(PERMISSIONS.SITE_CONTENT_UPDATE)
  @Post('slides')
  create(@Body({ schema: heroSlideSchema }) body: HeroSlideBody) {
    return this.createSlide.execute(body);
  }

  @ApiOperation({ summary: 'Edita textos, botones y si está activo' })
  @ApiBearerAuth()
  @RequirePermission(PERMISSIONS.SITE_CONTENT_UPDATE)
  @Put('slides/:id')
  update(
    @Param('id', { schema: slideIdSchema }) id: string,
    @Body({ schema: heroSlideSchema }) body: HeroSlideBody,
  ) {
    return this.updateSlide.execute(id, body);
  }

  @ApiOperation({ summary: 'Borra el slide y su imagen' })
  @ApiBearerAuth()
  @RequirePermission(PERMISSIONS.SITE_CONTENT_UPDATE)
  @Delete('slides/:id')
  @HttpCode(204)
  async remove(@Param('id', { schema: slideIdSchema }) id: string) {
    await this.deleteSlide.execute(id);
  }

  @ApiOperation({ summary: 'Cambia el orden: ids de todos los slides, del primero al último' })
  @ApiBearerAuth()
  @RequirePermission(PERMISSIONS.SITE_CONTENT_UPDATE)
  @Put('order')
  reorder(@Body({ schema: reorderHeroSlidesSchema }) body: ReorderHeroSlidesBody) {
    return this.reorderSlides.execute(body.ids);
  }

  @ApiOperation({ summary: 'Sube la imagen del slide (JPEG, PNG, WebP o AVIF, máx. 5 MB)' })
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
  @Post('slides/:id/image')
  @HttpCode(200)
  // Los guards corren antes que el interceptor: sin permiso no se escribe ningún archivo.
  @UseInterceptors(
    FileInterceptor('image', {
      storage: uploadToDisk({
        disk: MEDIA_DISK,
        contentTypes: IMAGE_CONTENT_TYPES, // tipo detectado por los bytes; otro => 415
        key: (file) => `site/home/hero/${randomUUID()}${file.extension}`,
      }),
      limits: { fileSize: MAX_HERO_IMAGE_BYTES, files: 1 }, // más grande => 413
    }),
  )
  uploadImage(
    @Param('id', { schema: slideIdSchema }) id: string,
    @UploadedFile() file: StoredUpload | undefined,
  ) {
    if (!file) throw new BadRequestException('Falta el archivo en el campo "image"');
    return this.setImage.execute(id, file.key);
  }

  @ApiOperation({ summary: 'Quita la imagen del slide' })
  @ApiBearerAuth()
  @RequirePermission(PERMISSIONS.SITE_CONTENT_UPDATE)
  @Delete('slides/:id/image')
  deleteImage(@Param('id', { schema: slideIdSchema }) id: string) {
    return this.removeImage.execute(id);
  }
}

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

/** Home hero (carousel): public GET for trebol-web; the rest is for the admin. */
@ApiTags('Website · Home')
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

  @ApiOperation({ summary: 'Active slides, in order (public: used by trebol-web)' })
  @Public()
  @Get()
  async published() {
    return { slides: await this.listPublished.execute() };
  }

  @ApiOperation({ summary: 'All slides, active and inactive, in order' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.SITE_CONTENT_UPDATE)
  @Get('slides')
  list() {
    return this.listAll.execute();
  }

  @ApiOperation({ summary: 'A slide' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.SITE_CONTENT_UPDATE)
  @Get('slides/:id')
  get(@Param('id', { schema: slideIdSchema }) id: string) {
    return this.getOne.execute(id);
  }

  @ApiOperation({ summary: 'Creates a slide at the end of the carousel (without an image)' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.SITE_CONTENT_UPDATE)
  @Post('slides')
  create(@Body({ schema: heroSlideSchema }) body: HeroSlideBody) {
    return this.createSlide.execute(body);
  }

  @ApiOperation({ summary: 'Edits texts, buttons and whether it is active' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.SITE_CONTENT_UPDATE)
  @Put('slides/:id')
  update(
    @Param('id', { schema: slideIdSchema }) id: string,
    @Body({ schema: heroSlideSchema }) body: HeroSlideBody,
  ) {
    return this.updateSlide.execute(id, body);
  }

  @ApiOperation({ summary: 'Deletes the slide and its image' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.SITE_CONTENT_UPDATE)
  @Delete('slides/:id')
  @HttpCode(204)
  async remove(@Param('id', { schema: slideIdSchema }) id: string) {
    await this.deleteSlide.execute(id);
  }

  @ApiOperation({ summary: 'Changes the order: ids of every slide, first to last' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.SITE_CONTENT_UPDATE)
  @Put('order')
  reorder(@Body({ schema: reorderHeroSlidesSchema }) body: ReorderHeroSlidesBody) {
    return this.reorderSlides.execute(body.ids);
  }

  @ApiOperation({ summary: 'Uploads the slide image (JPEG, PNG, WebP or AVIF, max. 20 MB)' })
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
  @Post('slides/:id/image')
  @HttpCode(200)
  // Guards run before the interceptor: without permission no file is written.
  @UseInterceptors(
    FileInterceptor('image', {
      storage: uploadToDisk({
        disk: MEDIA_DISK,
        contentTypes: IMAGE_CONTENT_TYPES, // type detected from the bytes; any other => 415
        key: (file) => `site/home/hero/${randomUUID()}${file.extension}`,
      }),
      limits: { fileSize: MAX_HERO_IMAGE_BYTES, files: 1 }, // larger => 413
    }),
  )
  uploadImage(
    @Param('id', { schema: slideIdSchema }) id: string,
    @UploadedFile() file: StoredUpload | undefined,
  ) {
    if (!file) throw new BadRequestException('Missing file in the "image" field');
    return this.setImage.execute(id, file.key);
  }

  @ApiOperation({ summary: 'Removes the slide image' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.SITE_CONTENT_UPDATE)
  @Delete('slides/:id/image')
  deleteImage(@Param('id', { schema: slideIdSchema }) id: string) {
    return this.removeImage.execute(id);
  }
}

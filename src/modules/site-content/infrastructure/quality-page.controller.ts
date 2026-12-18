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
import { ApiBody, ApiConsumes, ApiCookieAuth, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import {
  IMAGE_CONTENT_TYPES,
  MEDIA_DISK,
} from '../../../shared/infrastructure/storage/media-storage.module.js';
import { RequirePermission } from '../../auth/infrastructure/require-permission.decorator.js';
import { PERMISSIONS } from '../../permissions/domain/permission-catalog.js';
import {
  GetQualityPageUseCase,
  RemoveQualityImageUseCase,
  SetQualityImageUseCase,
  UpdateQualityPageUseCase,
} from '../application/quality-page.use-cases.js';
import { QUALITY_IMAGE_SLOTS } from '../domain/quality-page.js';
import {
  MAX_HERO_IMAGE_BYTES,
  qualityImageSlotSchema,
  qualityPageSchema,
  type QualityPageBody,
} from './site-content.schemas.js';

/** "Our Quality Standards": public GET (trebol-web and admin); editing requires site-content.update. */
@ApiTags('Website · Quality')
@Controller('site/quality')
export class QualityPageController {
  constructor(
    private readonly getPage: GetQualityPageUseCase,
    private readonly updatePage: UpdateQualityPageUseCase,
    private readonly setImage: SetQualityImageUseCase,
    private readonly removeImage: RemoveQualityImageUseCase,
  ) {}

  @ApiOperation({ summary: 'All the texts and images of the Quality page (public)' })
  @Public()
  @Get()
  get() {
    return this.getPage.execute();
  }

  @ApiOperation({ summary: 'Edits all the texts (the images are kept)' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.SITE_CONTENT_UPDATE)
  @Put()
  update(@Body({ schema: qualityPageSchema }) body: QualityPageBody) {
    return this.updatePage.execute(body);
  }

  @ApiOperation({ summary: 'Uploads one of the page images (JPEG, PNG, WebP or AVIF, max. 20 MB)' })
  @ApiParam({ name: 'slot', enum: QUALITY_IMAGE_SLOTS })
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
  @Post('images/:slot')
  @HttpCode(200)
  // Guards run before the interceptor: without permission no file is written.
  @UseInterceptors(
    FileInterceptor('image', {
      storage: uploadToDisk({
        disk: MEDIA_DISK,
        contentTypes: IMAGE_CONTENT_TYPES, // type detected from the bytes; any other => 415
        key: (file) => `site/quality/${randomUUID()}${file.extension}`,
      }),
      limits: { fileSize: MAX_HERO_IMAGE_BYTES, files: 1 }, // larger => 413
    }),
  )
  uploadImage(
    // No pipe: pipes run after the interceptor has written the file. An unknown slot
    // gets a 404 from the use case, which deletes the file.
    @Param('slot') slot: string,
    @UploadedFile() file: StoredUpload | undefined,
  ) {
    if (!file) throw new BadRequestException('Missing file in the "image" field');
    return this.setImage.execute(slot, file.key);
  }

  @ApiOperation({ summary: 'Removes one of the page images (the site goes back to its default)' })
  @ApiParam({ name: 'slot', enum: QUALITY_IMAGE_SLOTS })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.SITE_CONTENT_UPDATE)
  @Delete('images/:slot')
  deleteImage(@Param('slot', { schema: qualityImageSlotSchema }) slot: string) {
    return this.removeImage.execute(slot);
  }
}

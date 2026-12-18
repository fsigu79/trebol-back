import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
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
  GetOriginSectionUseCase,
  RemoveOriginImageUseCase,
  SetOriginImageUseCase,
  UpdateOriginSectionUseCase,
} from '../application/origin-section.use-cases.js';
import {
  MAX_HERO_IMAGE_BYTES,
  originSectionSchema,
  type OriginSectionBody,
} from './site-content.schemas.js';

/** Home "Our Origin": public GET (trebol-web and admin); editing requires site-content.update. */
@ApiTags('Website · Home')
@Controller('site/home/origin')
export class OriginSectionController {
  constructor(
    private readonly getSection: GetOriginSectionUseCase,
    private readonly updateSection: UpdateOriginSectionUseCase,
    private readonly setImage: SetOriginImageUseCase,
    private readonly removeImage: RemoveOriginImageUseCase,
  ) {}

  @ApiOperation({ summary: 'Eyebrow, title, text, button and image of "Our Origin" (public)' })
  @Public()
  @Get()
  get() {
    return this.getSection.execute();
  }

  @ApiOperation({ summary: 'Edits eyebrow, title, text and button' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.SITE_CONTENT_UPDATE)
  @Put()
  update(@Body({ schema: originSectionSchema }) body: OriginSectionBody) {
    return this.updateSection.execute(body);
  }

  @ApiOperation({ summary: 'Uploads the section image (JPEG, PNG, WebP or AVIF, max. 20 MB)' })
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
  @Post('image')
  @HttpCode(200)
  // Guards run before the interceptor: without permission no file is written.
  @UseInterceptors(
    FileInterceptor('image', {
      storage: uploadToDisk({
        disk: MEDIA_DISK,
        contentTypes: IMAGE_CONTENT_TYPES, // type detected from the bytes; any other => 415
        key: (file) => `site/home/origin/${randomUUID()}${file.extension}`,
      }),
      limits: { fileSize: MAX_HERO_IMAGE_BYTES, files: 1 }, // larger => 413
    }),
  )
  uploadImage(@UploadedFile() file: StoredUpload | undefined) {
    if (!file) throw new BadRequestException('Missing file in the "image" field');
    return this.setImage.execute(file.key);
  }

  @ApiOperation({ summary: 'Removes the image (the site goes back to its default)' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.SITE_CONTENT_UPDATE)
  @Delete('image')
  deleteImage() {
    return this.removeImage.execute();
  }
}

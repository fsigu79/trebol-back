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
  GetCertificationsSectionUseCase,
  RemoveCertificationsImageUseCase,
  SetCertificationsImageUseCase,
  UpdateCertificationsSectionUseCase,
} from '../application/certifications-section.use-cases.js';
import {
  MAX_HERO_IMAGE_BYTES,
  certificationsSectionSchema,
  type CertificationsSectionBody,
} from './site-content.schemas.js';

/** Home certifications: public GET (trebol-web and admin); editing requires site-content.update. */
@ApiTags('Website · Home')
@Controller('site/home/certifications')
export class CertificationsSectionController {
  constructor(
    private readonly getSection: GetCertificationsSectionUseCase,
    private readonly updateSection: UpdateCertificationsSectionUseCase,
    private readonly setImage: SetCertificationsImageUseCase,
    private readonly removeImage: RemoveCertificationsImageUseCase,
  ) {}

  @ApiOperation({ summary: 'Title, intro, button, image and certifications (public)' })
  @Public()
  @Get()
  get() {
    return this.getSection.execute();
  }

  @ApiOperation({ summary: 'Edits title, intro, button and the list of certifications (1 to 4)' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.SITE_CONTENT_UPDATE)
  @Put()
  update(@Body({ schema: certificationsSectionSchema }) body: CertificationsSectionBody) {
    return this.updateSection.execute(body);
  }

  @ApiOperation({ summary: 'Uploads the background image (JPEG, PNG, WebP or AVIF, max. 20 MB)' })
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
        key: (file) => `site/home/certifications/${randomUUID()}${file.extension}`,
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

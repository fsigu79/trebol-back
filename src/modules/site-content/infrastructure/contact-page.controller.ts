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
  ApiBody,
  ApiConsumes,
  ApiCookieAuth,
  ApiOperation,
  ApiTags,
  type ApiBodyOptions,
} from '@nestjs/swagger';
import {
  IMAGE_CONTENT_TYPES,
  MEDIA_DISK,
} from '../../../shared/infrastructure/storage/media-storage.module.js';
import { RequirePermission } from '../../auth/infrastructure/require-permission.decorator.js';
import { PERMISSIONS } from '../../permissions/domain/permission-catalog.js';
import {
  GetContactPageUseCase,
  RemoveContactBannerImageUseCase,
  RemoveSalesPersonPhotoUseCase,
  SetContactBannerImageUseCase,
  SetSalesPersonPhotoUseCase,
  UpdateContactPageUseCase,
} from '../application/contact-page.use-cases.js';
import {
  MAX_HERO_IMAGE_BYTES,
  contactPageSchema,
  personIdSchema,
  type ContactPageBody,
} from './site-content.schemas.js';

const IMAGE_BODY: ApiBodyOptions = {
  schema: {
    type: 'object',
    required: ['image'],
    properties: { image: { type: 'string', format: 'binary' } },
  },
};

/** One image in the "image" field; type detected from the bytes (any other => 415), larger => 413. */
const imageUpload = (folder: string) =>
  FileInterceptor('image', {
    storage: uploadToDisk({
      disk: MEDIA_DISK,
      contentTypes: IMAGE_CONTENT_TYPES,
      key: (file) => `site/contact/${folder}/${randomUUID()}${file.extension}`,
    }),
    limits: { fileSize: MAX_HERO_IMAGE_BYTES, files: 1 },
  });

/** "Contact Us": public GET (trebol-web and admin); editing requires site-content.update. */
@ApiTags('Website · Contact Us')
@Controller('site/contact')
export class ContactPageController {
  constructor(
    private readonly getPage: GetContactPageUseCase,
    private readonly updatePage: UpdateContactPageUseCase,
    private readonly setBanner: SetContactBannerImageUseCase,
    private readonly removeBanner: RemoveContactBannerImageUseCase,
    private readonly setPhoto: SetSalesPersonPhotoUseCase,
    private readonly removePhoto: RemoveSalesPersonPhotoUseCase,
  ) {}

  @ApiOperation({ summary: 'Banner, sales team (with photos) and hours (public)' })
  @Public()
  @Get()
  get() {
    return this.getPage.execute();
  }

  @ApiOperation({
    summary: 'Edits banner texts, the team (1 to 6 people, in order) and hours',
    description: 'People without an id are new. People missing from the list are removed with their photo.',
  })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.SITE_CONTENT_UPDATE)
  @Put()
  update(@Body({ schema: contactPageSchema }) body: ContactPageBody) {
    return this.updatePage.execute(body);
  }

  @ApiOperation({ summary: 'Uploads the banner image (JPEG, PNG, WebP or AVIF, max. 20 MB)' })
  @ApiCookieAuth()
  @ApiConsumes('multipart/form-data')
  @ApiBody(IMAGE_BODY)
  @RequirePermission(PERMISSIONS.SITE_CONTENT_UPDATE)
  @Post('banner-image')
  @HttpCode(200)
  // Guards run before the interceptor: without permission no file is written.
  @UseInterceptors(imageUpload('banner'))
  uploadBanner(@UploadedFile() file: StoredUpload | undefined) {
    if (!file) throw new BadRequestException('Missing file in the "image" field');
    return this.setBanner.execute(file.key);
  }

  @ApiOperation({ summary: 'Removes the banner image (the site goes back to its default)' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.SITE_CONTENT_UPDATE)
  @Delete('banner-image')
  deleteBanner() {
    return this.removeBanner.execute();
  }

  @ApiOperation({ summary: "Uploads a team member's photo (JPEG, PNG, WebP or AVIF, max. 20 MB)" })
  @ApiCookieAuth()
  @ApiConsumes('multipart/form-data')
  @ApiBody(IMAGE_BODY)
  @RequirePermission(PERMISSIONS.SITE_CONTENT_UPDATE)
  @Post('team/:personId/photo')
  @HttpCode(200)
  @UseInterceptors(imageUpload('team'))
  uploadPhoto(
    // No pipe here: pipes run after the interceptor has written the file. An id that isn't
    // on the team (malformed included) gets a 404 from the use case, which deletes the file.
    @Param('personId') personId: string,
    @UploadedFile() file: StoredUpload | undefined,
  ) {
    if (!file) throw new BadRequestException('Missing file in the "image" field');
    return this.setPhoto.execute(personId, file.key);
  }

  @ApiOperation({ summary: "Removes a team member's photo" })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.SITE_CONTENT_UPDATE)
  @Delete('team/:personId/photo')
  deletePhoto(@Param('personId', { schema: personIdSchema }) personId: string) {
    return this.removePhoto.execute(personId);
  }
}

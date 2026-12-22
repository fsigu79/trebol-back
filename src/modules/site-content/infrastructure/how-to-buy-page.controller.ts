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
import { ApiBody, ApiConsumes, ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  IMAGE_CONTENT_TYPES,
  MEDIA_DISK,
} from '../../../shared/infrastructure/storage/media-storage.module.js';
import { RequirePermission } from '../../auth/infrastructure/require-permission.decorator.js';
import { PERMISSIONS } from '../../permissions/domain/permission-catalog.js';
import {
  GetHowToBuyPageUseCase,
  RemoveHowToBuyBannerUseCase,
  SetHowToBuyBannerUseCase,
  UpdateHowToBuyPageUseCase,
} from '../application/how-to-buy-page.use-cases.js';
import {
  MAX_HERO_IMAGE_BYTES,
  howToBuyPageSchema,
  type HowToBuyPageBody,
} from './site-content.schemas.js';

/** "How to Buy" page: public GET (trebol-web and admin); editing requires site-how-to-buy.update. */
@ApiTags('Website · How to Buy page')
@Controller('site/how-to-buy')
export class HowToBuyPageController {
  constructor(
    private readonly getPage: GetHowToBuyPageUseCase,
    private readonly updatePage: UpdateHowToBuyPageUseCase,
    private readonly setBanner: SetHowToBuyBannerUseCase,
    private readonly removeBanner: RemoveHowToBuyBannerUseCase,
  ) {}

  @ApiOperation({ summary: 'All the texts and the banner image of the How to Buy page (public)' })
  @Public()
  @Get()
  get() {
    return this.getPage.execute();
  }

  @ApiOperation({ summary: 'Edits all the texts (the banner image is kept)' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.SITE_HOW_TO_BUY_UPDATE)
  @Put()
  update(@Body({ schema: howToBuyPageSchema }) body: HowToBuyPageBody) {
    return this.updatePage.execute(body);
  }

  @ApiOperation({ summary: 'Uploads the banner image (JPEG, PNG, WebP or AVIF, max. 20 MB)' })
  @ApiCookieAuth()
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['image'],
      properties: { image: { type: 'string', format: 'binary' } },
    },
  })
  @RequirePermission(PERMISSIONS.SITE_HOW_TO_BUY_UPDATE)
  @Post('banner-image')
  @HttpCode(200)
  // Guards run before the interceptor: without permission no file is written.
  @UseInterceptors(
    FileInterceptor('image', {
      storage: uploadToDisk({
        disk: MEDIA_DISK,
        contentTypes: IMAGE_CONTENT_TYPES, // type detected from the bytes; any other => 415
        key: (file) => `site/how-to-buy/${randomUUID()}${file.extension}`,
      }),
      limits: { fileSize: MAX_HERO_IMAGE_BYTES, files: 1 }, // larger => 413
    }),
  )
  uploadBanner(@UploadedFile() file: StoredUpload | undefined) {
    if (!file) throw new BadRequestException('Missing file in the "image" field');
    return this.setBanner.execute(file.key);
  }

  @ApiOperation({ summary: 'Removes the banner image (the site goes back to its default)' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.SITE_HOW_TO_BUY_UPDATE)
  @Delete('banner-image')
  deleteBanner() {
    return this.removeBanner.execute();
  }
}

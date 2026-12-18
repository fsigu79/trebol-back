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
  ApiParam,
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
  GetFarmPageUseCase,
  RemoveFarmImageUseCase,
  RemoveFarmVideoThumbnailUseCase,
  SetFarmImageUseCase,
  SetFarmVideoThumbnailUseCase,
  UpdateFarmPageUseCase,
} from '../application/farm-page.use-cases.js';
import { FARM_IMAGE_SLOTS } from '../domain/farm-page.js';
import {
  MAX_HERO_IMAGE_BYTES,
  farmImageSlotSchema,
  farmPageSchema,
  videoIdSchema,
  type FarmPageBody,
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
      key: (file) => `site/farm/${folder}/${randomUUID()}${file.extension}`,
    }),
    limits: { fileSize: MAX_HERO_IMAGE_BYTES, files: 1 },
  });

/** "Our Farm": public GET (trebol-web and admin); editing requires site-content.update. */
@ApiTags('Website · Our Farm')
@Controller('site/farm')
export class FarmPageController {
  constructor(
    private readonly getPage: GetFarmPageUseCase,
    private readonly updatePage: UpdateFarmPageUseCase,
    private readonly setImage: SetFarmImageUseCase,
    private readonly removeImage: RemoveFarmImageUseCase,
    private readonly setThumbnail: SetFarmVideoThumbnailUseCase,
    private readonly removeThumbnail: RemoveFarmVideoThumbnailUseCase,
  ) {}

  @ApiOperation({ summary: 'All the texts, images and videos of Our Farm (public)' })
  @Public()
  @Get()
  get() {
    return this.getPage.execute();
  }

  @ApiOperation({
    summary: 'Edits all the texts and the videos (1 to 3, in order)',
    description: 'Videos without an id are new. Videos missing from the list are removed with their thumbnail.',
  })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.SITE_CONTENT_UPDATE)
  @Put()
  update(@Body({ schema: farmPageSchema }) body: FarmPageBody) {
    return this.updatePage.execute(body);
  }

  @ApiOperation({ summary: 'Uploads one of the page images (JPEG, PNG, WebP or AVIF, max. 20 MB)' })
  @ApiParam({ name: 'slot', enum: FARM_IMAGE_SLOTS })
  @ApiCookieAuth()
  @ApiConsumes('multipart/form-data')
  @ApiBody(IMAGE_BODY)
  @RequirePermission(PERMISSIONS.SITE_CONTENT_UPDATE)
  @Post('images/:slot')
  @HttpCode(200)
  // Guards run before the interceptor: without permission no file is written.
  @UseInterceptors(imageUpload('images'))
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
  @ApiParam({ name: 'slot', enum: FARM_IMAGE_SLOTS })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.SITE_CONTENT_UPDATE)
  @Delete('images/:slot')
  deleteImage(@Param('slot', { schema: farmImageSlotSchema }) slot: string) {
    return this.removeImage.execute(slot);
  }

  @ApiOperation({ summary: "Uploads a video's thumbnail (JPEG, PNG, WebP or AVIF, max. 20 MB)" })
  @ApiCookieAuth()
  @ApiConsumes('multipart/form-data')
  @ApiBody(IMAGE_BODY)
  @RequirePermission(PERMISSIONS.SITE_CONTENT_UPDATE)
  @Post('videos/:videoId/thumbnail')
  @HttpCode(200)
  @UseInterceptors(imageUpload('videos'))
  uploadThumbnail(
    // No pipe (see uploadImage): a video not on the page gets a 404 and the file is deleted.
    @Param('videoId') videoId: string,
    @UploadedFile() file: StoredUpload | undefined,
  ) {
    if (!file) throw new BadRequestException('Missing file in the "image" field');
    return this.setThumbnail.execute(videoId, file.key);
  }

  @ApiOperation({ summary: "Removes a video's thumbnail" })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.SITE_CONTENT_UPDATE)
  @Delete('videos/:videoId/thumbnail')
  deleteThumbnail(@Param('videoId', { schema: videoIdSchema }) videoId: string) {
    return this.removeThumbnail.execute(videoId);
  }
}

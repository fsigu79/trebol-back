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

/** Certificaciones del home: GET público (trebol-web y admin); editar exige site-content.update. */
@ApiTags('Sitio web · Home')
@Controller('site/home/certifications')
export class CertificationsSectionController {
  constructor(
    private readonly getSection: GetCertificationsSectionUseCase,
    private readonly updateSection: UpdateCertificationsSectionUseCase,
    private readonly setImage: SetCertificationsImageUseCase,
    private readonly removeImage: RemoveCertificationsImageUseCase,
  ) {}

  @ApiOperation({ summary: 'Título, introducción, botón, imagen y certificaciones (público)' })
  @Public()
  @Get()
  get() {
    return this.getSection.execute();
  }

  @ApiOperation({ summary: 'Edita título, introducción, botón y la lista de certificaciones (1 a 4)' })
  @ApiBearerAuth()
  @RequirePermission(PERMISSIONS.SITE_CONTENT_UPDATE)
  @Put()
  update(@Body({ schema: certificationsSectionSchema }) body: CertificationsSectionBody) {
    return this.updateSection.execute(body);
  }

  @ApiOperation({ summary: 'Sube la imagen de fondo (JPEG, PNG, WebP o AVIF, máx. 5 MB)' })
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
  @Post('image')
  @HttpCode(200)
  // Los guards corren antes que el interceptor: sin permiso no se escribe ningún archivo.
  @UseInterceptors(
    FileInterceptor('image', {
      storage: uploadToDisk({
        disk: MEDIA_DISK,
        contentTypes: IMAGE_CONTENT_TYPES, // tipo detectado por los bytes; otro => 415
        key: (file) => `site/home/certifications/${randomUUID()}${file.extension}`,
      }),
      limits: { fileSize: MAX_HERO_IMAGE_BYTES, files: 1 }, // más grande => 413
    }),
  )
  uploadImage(@UploadedFile() file: StoredUpload | undefined) {
    if (!file) throw new BadRequestException('Falta el archivo en el campo "image"');
    return this.setImage.execute(file.key);
  }

  @ApiOperation({ summary: 'Quita la imagen (el sitio vuelve a la suya por defecto)' })
  @ApiBearerAuth()
  @RequirePermission(PERMISSIONS.SITE_CONTENT_UPDATE)
  @Delete('image')
  deleteImage() {
    return this.removeImage.execute();
  }
}

import { Body, Controller, Get, Param, Put } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { RequirePermission } from '../../auth/infrastructure/require-permission.decorator.js';
import { PERMISSIONS } from '../../permissions/domain/permission-catalog.js';
import {
  GetLegalDocumentUseCase,
  UpdateLegalDocumentUseCase,
} from '../application/legal-documents.use-cases.js';
import {
  LEGAL_DOCUMENT_KINDS,
  type LegalDocumentKind,
} from '../domain/legal-document.js';
import {
  legalDocumentKindSchema,
  legalDocumentSchema,
  type LegalDocumentBody,
} from './site-content.schemas.js';

/** Documentos legales: GET público (trebol-web y admin); editar exige site-content.update. */
@ApiTags('Sitio web · Legal')
@Controller('site/legal')
export class LegalDocumentsController {
  constructor(
    private readonly getDocument: GetLegalDocumentUseCase,
    private readonly updateDocument: UpdateLegalDocumentUseCase,
  ) {}

  @ApiOperation({
    summary: 'Banner, fecha y secciones del documento (público)',
  })
  @ApiParam({ name: 'kind', enum: LEGAL_DOCUMENT_KINDS })
  @Public()
  @Get(':kind')
  get(
    @Param('kind', { schema: legalDocumentKindSchema }) kind: LegalDocumentKind,
  ) {
    return this.getDocument.execute(kind);
  }

  @ApiOperation({
    summary: 'Edita el banner, la fecha y las secciones del documento',
  })
  @ApiParam({ name: 'kind', enum: LEGAL_DOCUMENT_KINDS })
  @ApiBearerAuth()
  @RequirePermission(PERMISSIONS.SITE_CONTENT_UPDATE)
  @Put(':kind')
  update(
    @Param('kind', { schema: legalDocumentKindSchema }) kind: LegalDocumentKind,
    @Body({ schema: legalDocumentSchema }) body: LegalDocumentBody,
  ) {
    return this.updateDocument.execute(kind, body);
  }
}

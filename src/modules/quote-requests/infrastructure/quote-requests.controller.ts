import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { RequirePermission } from '../../auth/infrastructure/require-permission.decorator.js';
import { PERMISSIONS } from '../../permissions/domain/permission-catalog.js';
import {
  DeleteQuoteRequestUseCase,
  GetQuoteRequestStatsUseCase,
  GetQuoteRequestUseCase,
  ListQuoteRequestsUseCase,
  SubmitQuoteRequestUseCase,
  UpdateQuoteRequestStatusUseCase,
} from '../application/quote-requests.use-cases.js';
import {
  listQuoteRequestsQuerySchema,
  quoteRequestIdSchema,
  quoteRequestSchema,
  quoteRequestStatusSchema,
  type ListQuoteRequestsQuery,
  type QuoteRequestBody,
  type QuoteRequestStatusBody,
} from './quote-requests.schemas.js';

/** Ventana del límite de envíos del formulario: 10 minutos. */
const SUBMIT_WINDOW_MS = 10 * 60_000;
/**
 * Envíos por IP en esa ventana: QUOTE_REQUESTS_RATE_LIMIT (validada en env.ts), 5 por defecto.
 * Se lee en cada petición para que los e2e puedan subirlo (y bajarlo para probar el 429).
 */
const submitLimit = () => Number(process.env.QUOTE_REQUESTS_RATE_LIMIT) || 5;

/** Solicitudes (cotizaciones y mensajes de contacto): POST es público (formularios de trebol-web); el resto, para el admin. */
@ApiTags('Cotizaciones')
@Controller('quote-requests')
export class QuoteRequestsController {
  constructor(
    private readonly submitQuote: SubmitQuoteRequestUseCase,
    private readonly listAll: ListQuoteRequestsUseCase,
    private readonly getOne: GetQuoteRequestUseCase,
    private readonly getStats: GetQuoteRequestStatsUseCase,
    private readonly updateStatus: UpdateQuoteRequestStatusUseCase,
    private readonly deleteQuote: DeleteQuoteRequestUseCase,
  ) {}

  @ApiOperation({
    summary:
      'Envía una solicitud desde el sitio (público). Responde 201 { id, createdAt, number, reference } (reference: TR-00001). type "quote" (por defecto, "Get Your Quote") exige productIds y responde 422 con unavailableProductIds si alguno ya no está publicado; type "contact" ("Contact Us") va sin productos',
  })
  @Public()
  @Throttle({ default: { limit: submitLimit, ttl: SUBMIT_WINDOW_MS } })
  @Post()
  submit(@Body({ schema: quoteRequestSchema }) body: QuoteRequestBody) {
    return this.submitQuote.execute(body);
  }

  @ApiOperation({
    summary:
      'Solicitudes (cotizaciones y mensajes de contacto), de la más reciente a la más antigua, filtrables por estado y tipo, con cuántas hay por estado (counts) y por tipo (typeCounts)',
  })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.QUOTE_REQUESTS_READ)
  @Get()
  list(@Query({ schema: listQuoteRequestsQuerySchema }) query: ListQuoteRequestsQuery) {
    return this.listAll.execute(query);
  }

  @ApiOperation({
    summary:
      'Resumen para el dashboard: solicitudes por mes y tipo de los últimos 6 meses (hora de Ecuador, con ceros), los 5 productos más cotizados, los 5 países que más escriben y cuántos ya importan de Ecuador',
  })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.QUOTE_REQUESTS_READ)
  @Get('stats')
  stats() {
    return this.getStats.execute();
  }

  @ApiOperation({ summary: 'Una solicitud de cotización con sus productos' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.QUOTE_REQUESTS_READ)
  @Get(':id')
  findOne(@Param('id', { schema: quoteRequestIdSchema }) id: string) {
    return this.getOne.execute(id);
  }

  @ApiOperation({ summary: 'Cambia el estado de una solicitud (new, in_progress, closed)' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.QUOTE_REQUESTS_UPDATE)
  @Patch(':id')
  setStatus(
    @Param('id', { schema: quoteRequestIdSchema }) id: string,
    @Body({ schema: quoteRequestStatusSchema }) body: QuoteRequestStatusBody,
  ) {
    return this.updateStatus.execute(id, body.status);
  }

  @ApiOperation({ summary: 'Borra una solicitud de cotización' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.QUOTE_REQUESTS_DELETE)
  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', { schema: quoteRequestIdSchema }) id: string) {
    await this.deleteQuote.execute(id);
  }
}

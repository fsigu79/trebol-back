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

/** Window of the form submission limit: 10 minutes. */
const SUBMIT_WINDOW_MS = 10 * 60_000;
/**
 * Submissions per IP in that window: QUOTE_REQUESTS_RATE_LIMIT (validated in env.ts), 5 by default.
 * Read on every request so the e2e tests can raise it (and lower it to test the 429).
 */
const submitLimit = () => Number(process.env.QUOTE_REQUESTS_RATE_LIMIT) || 5;

/** Requests (quotes and contact messages): POST is public (trebol-web forms); the rest is for the admin. */
@ApiTags('Quote requests')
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
      'Submits a request from the site (public). Responds 201 { id, createdAt, number, reference } (reference: TR-00001). type "quote" (default, "Get Your Quote") requires productIds and responds 422 with unavailableProductIds if any is no longer published; type "contact" ("Contact Us") has no products',
  })
  @Public()
  @Throttle({ default: { limit: submitLimit, ttl: SUBMIT_WINDOW_MS } })
  @Post()
  submit(@Body({ schema: quoteRequestSchema }) body: QuoteRequestBody) {
    return this.submitQuote.execute(body);
  }

  @ApiOperation({
    summary:
      'Requests (quotes and contact messages), newest to oldest, filterable by status and type, with how many there are by status (counts) and by type (typeCounts)',
  })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.QUOTE_REQUESTS_READ)
  @Get()
  list(@Query({ schema: listQuoteRequestsQuerySchema }) query: ListQuoteRequestsQuery) {
    return this.listAll.execute(query);
  }

  @ApiOperation({
    summary:
      'Dashboard summary: requests by month and type for the last 6 months (Ecuador time, zero-filled), the 5 most quoted products, the 5 countries that write the most and how many already import from Ecuador',
  })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.QUOTE_REQUESTS_READ)
  @Get('stats')
  stats() {
    return this.getStats.execute();
  }

  @ApiOperation({ summary: 'A quote request with its products' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.QUOTE_REQUESTS_READ)
  @Get(':id')
  findOne(@Param('id', { schema: quoteRequestIdSchema }) id: string) {
    return this.getOne.execute(id);
  }

  @ApiOperation({ summary: 'Changes the status of a request (new, in_progress, closed)' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.QUOTE_REQUESTS_UPDATE)
  @Patch(':id')
  setStatus(
    @Param('id', { schema: quoteRequestIdSchema }) id: string,
    @Body({ schema: quoteRequestStatusSchema }) body: QuoteRequestStatusBody,
  ) {
    return this.updateStatus.execute(id, body.status);
  }

  @ApiOperation({ summary: 'Deletes a quote request' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.QUOTE_REQUESTS_DELETE)
  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', { schema: quoteRequestIdSchema }) id: string) {
    await this.deleteQuote.execute(id);
  }
}

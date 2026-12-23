import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../../../config/env.js';
import { NotifyAdministratorsUseCase } from '../../mail/application/mail-settings.use-cases.js';
import type { QuoteRequest } from '../domain/quote-request.js';
import type { QuoteNotifier } from '../domain/quote-notifier.port.js';
import { buildQuoteRequestMail } from './quote-request-mail.js';

/** Emails each new request to the recipients picked in Settings › Email. */
@Injectable()
export class MailQuoteNotifier implements QuoteNotifier {
  constructor(
    private readonly notify: NotifyAdministratorsUseCase,
    private readonly config: ConfigService<Env, true>,
  ) {}

  async notifyNew(request: QuoteRequest): Promise<void> {
    await this.notify.execute(
      buildQuoteRequestMail(
        request,
        this.config.get('ADMIN_URL', { infer: true }),
      ),
    );
  }
}

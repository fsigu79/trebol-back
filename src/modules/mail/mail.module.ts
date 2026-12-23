import { Module } from '@nestjs/common';
import { MailModule as NestMailModule } from '@nestjs/mail';
import { SecurityModule } from '../../shared/infrastructure/security/security.module.js';
import {
  GetMailSettingsUseCase,
  NotifyAdministratorsUseCase,
  SendTestMailUseCase,
  UpdateMailRecipientsUseCase,
  UpdateSmtpSettingsUseCase,
} from './application/mail-settings.use-cases.js';
import { MAIL_GATEWAY } from './domain/mail-gateway.port.js';
import { MAIL_SETTINGS_REPOSITORY } from './domain/mail-settings.repository.js';
import { DrizzleMailSettingsRepository } from './infrastructure/drizzle-mail-settings.repository.js';
import { MailSettingsController } from './infrastructure/mail-settings.controller.js';
import {
  SettingsOnlyTransport,
  SmtpMailGateway,
} from './infrastructure/smtp-mail.gateway.js';

/**
 * Email: SMTP settings kept encrypted in the database (Settings › Email) and the
 * notifications to administrators. Exports `NotifyAdministratorsUseCase`.
 */
@Module({
  imports: [
    SecurityModule,
    // Builds and validates messages; delivery uses the saved SMTP settings (SmtpMailGateway).
    NestMailModule.forRoot({
      transport: SettingsOnlyTransport,
      isGlobal: false,
      retry: false,
    }),
  ],
  controllers: [MailSettingsController],
  providers: [
    {
      provide: MAIL_SETTINGS_REPOSITORY,
      useClass: DrizzleMailSettingsRepository,
    },
    { provide: MAIL_GATEWAY, useClass: SmtpMailGateway },
    GetMailSettingsUseCase,
    UpdateSmtpSettingsUseCase,
    UpdateMailRecipientsUseCase,
    SendTestMailUseCase,
    NotifyAdministratorsUseCase,
  ],
  exports: [NotifyAdministratorsUseCase],
})
export class MailModule {}

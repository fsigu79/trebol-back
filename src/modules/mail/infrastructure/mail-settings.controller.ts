import { Body, Controller, Get, HttpCode, Post, Put } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePermission } from '../../auth/infrastructure/require-permission.decorator.js';
import { PERMISSIONS } from '../../permissions/domain/permission-catalog.js';
import type { AuthUser } from '../../auth/domain/auth-user.js';
import {
  GetMailSettingsUseCase,
  SendTestMailUseCase,
  UpdateMailRecipientsUseCase,
  UpdateSmtpSettingsUseCase,
} from '../application/mail-settings.use-cases.js';
import {
  mailRecipientsSchema,
  smtpSettingsSchema,
  type MailRecipientsBody,
  type SmtpSettingsBody,
} from './mail-settings.schemas.js';

/** Settings › Email: SMTP server and who receives the new quote requests. */
@ApiTags('Email settings')
@ApiCookieAuth()
@Controller('mail-settings')
export class MailSettingsController {
  constructor(
    private readonly getSettings: GetMailSettingsUseCase,
    private readonly updateSmtp: UpdateSmtpSettingsUseCase,
    private readonly updateRecipients: UpdateMailRecipientsUseCase,
    private readonly sendTest: SendTestMailUseCase,
  ) {}

  @Get()
  @RequirePermission(PERMISSIONS.MAIL_READ)
  @ApiOperation({
    summary: 'SMTP settings (without the password) and the recipients',
  })
  get() {
    return this.getSettings.execute();
  }

  @Put('smtp')
  @RequirePermission(PERMISSIONS.MAIL_UPDATE)
  @ApiOperation({ summary: 'Save the SMTP server (stored encrypted)' })
  saveSmtp(@Body({ schema: smtpSettingsSchema }) body: SmtpSettingsBody) {
    return this.updateSmtp.execute(body);
  }

  @Put('recipients')
  @HttpCode(204)
  @RequirePermission(PERMISSIONS.MAIL_UPDATE)
  @ApiOperation({
    summary: 'Pick who receives the quote request emails (administrators only)',
  })
  async saveRecipients(
    @Body({ schema: mailRecipientsSchema }) body: MailRecipientsBody,
  ) {
    await this.updateRecipients.execute(body.userIds);
  }

  @Post('test')
  @HttpCode(200)
  @RequirePermission(PERMISSIONS.MAIL_UPDATE)
  @ApiOperation({
    summary: 'Send a test email to the signed-in user, with the saved settings',
  })
  test(@CurrentUser() user: AuthUser) {
    return this.sendTest.execute(user.email);
  }
}

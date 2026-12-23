import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  MAIL_SETTINGS_REPOSITORY,
  type MailSettingsRepository,
} from '../domain/mail-settings.repository.js';
import {
  MAIL_GATEWAY,
  type MailGateway,
  type OutgoingMail,
} from '../domain/mail-gateway.port.js';
import {
  encryptionNotConfigured,
  mergeSmtp,
  notEligibleRecipients,
  smtpNotConfigured,
  toSmtpView,
  type RecipientCandidate,
  type SmtpSettingsInput,
  type SmtpSettingsView,
} from '../domain/mail-settings.js';

/** The email settings screen. */
export interface MailSettingsView {
  /** False when the server has no encryption key: nothing can be saved or sent. */
  available: boolean;
  smtp: SmtpSettingsView | null;
  /** Users who can be picked, each with whether they receive the emails. */
  recipients: (RecipientCandidate & { selected: boolean })[];
}

@Injectable()
export class GetMailSettingsUseCase {
  constructor(
    @Inject(MAIL_SETTINGS_REPOSITORY)
    private readonly settings: MailSettingsRepository,
  ) {}

  async execute(): Promise<MailSettingsView> {
    const [candidates, selected] = await Promise.all([
      this.settings.listCandidates(),
      this.settings.listRecipientIds(),
    ]);
    const picked = new Set(selected);
    const available = this.settings.available;
    return {
      available,
      smtp: available ? toSmtpView(await this.settings.findSmtp()) : null,
      recipients: candidates.map((c) => ({ ...c, selected: picked.has(c.id) })),
    };
  }
}

@Injectable()
export class UpdateSmtpSettingsUseCase {
  constructor(
    @Inject(MAIL_SETTINGS_REPOSITORY)
    private readonly settings: MailSettingsRepository,
  ) {}

  async execute(input: SmtpSettingsInput): Promise<SmtpSettingsView> {
    if (!this.settings.available) throw encryptionNotConfigured();
    // Unreadable saved settings (key changed) don't block saving new ones.
    const saved = await this.settings.findSmtp().catch(() => null);
    const smtp = mergeSmtp(input, saved);
    await this.settings.saveSmtp(smtp);
    return toSmtpView(smtp)!;
  }
}

@Injectable()
export class UpdateMailRecipientsUseCase {
  constructor(
    @Inject(MAIL_SETTINGS_REPOSITORY)
    private readonly settings: MailSettingsRepository,
  ) {}

  async execute(userIds: string[]): Promise<void> {
    const ids = [...new Set(userIds)];
    const eligible = new Set(
      (await this.settings.listCandidates()).map((c) => c.id),
    );
    const rejected = ids.filter((id) => !eligible.has(id));
    if (rejected.length) throw notEligibleRecipients(rejected);
    await this.settings.setRecipients(ids);
  }
}

/** Sends a test email with the saved settings, to the given address (the requester's). */
@Injectable()
export class SendTestMailUseCase {
  constructor(
    @Inject(MAIL_SETTINGS_REPOSITORY)
    private readonly settings: MailSettingsRepository,
    @Inject(MAIL_GATEWAY) private readonly gateway: MailGateway,
  ) {}

  async execute(to: string): Promise<{ sentTo: string }> {
    if (!this.settings.available) throw encryptionNotConfigured();
    const smtp = await this.settings.findSmtp();
    if (!smtp) throw smtpNotConfigured();
    await this.gateway.sendNow(smtp, {
      to: [to],
      subject: 'Trébol Admin · test email',
      html: '<p>This is a test email from Trébol Admin.</p><p>If you can read it, the SMTP settings work and new quote requests will be emailed to the selected recipients.</p>',
    });
    return { sentTo: to };
  }
}

/**
 * Emails the picked recipients (still active administrators). Never throws: a notification
 * that can't be sent is logged, and whatever triggered it carries on.
 */
@Injectable()
export class NotifyAdministratorsUseCase {
  private readonly logger = new Logger('MailNotifications');

  constructor(
    @Inject(MAIL_SETTINGS_REPOSITORY)
    private readonly settings: MailSettingsRepository,
    @Inject(MAIL_GATEWAY) private readonly gateway: MailGateway,
  ) {}

  async execute(
    mail: Omit<OutgoingMail, 'to'>,
  ): Promise<{ sent: boolean; recipients: number }> {
    try {
      if (!this.settings.available)
        return this.skip('no SETTINGS_ENCRYPTION_KEY');
      const [smtp, candidates, selected] = await Promise.all([
        this.settings.findSmtp(),
        this.settings.listCandidates(),
        this.settings.listRecipientIds(),
      ]);
      if (!smtp) return this.skip('SMTP not configured');
      const picked = new Set(selected);
      const to = candidates.filter((c) => picked.has(c.id)).map((c) => c.email);
      if (!to.length) return this.skip('no recipients selected');
      await this.gateway.send(smtp, { ...mail, to });
      return { sent: true, recipients: to.length };
    } catch (error) {
      this.logger.error(
        `Could not send "${mail.subject}": ${(error as Error).message}`,
      );
      return { sent: false, recipients: 0 };
    }
  }

  private skip(reason: string) {
    this.logger.warn(`Notification not sent: ${reason}`);
    return { sent: false, recipients: 0 };
  }
}

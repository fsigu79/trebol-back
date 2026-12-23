import { setTimeout as sleep } from 'node:timers/promises';
import { Injectable } from '@nestjs/common';
import {
  MailError,
  MailTransport,
  Mailer,
  SmtpTransport,
  type MailMessage,
  type MailTransportResult,
  type SmtpTransportOptions,
} from '@nestjs/mail';
import type { MailGateway, OutgoingMail } from '../domain/mail-gateway.port.js';
import {
  mailDeliveryFailed,
  type SmtpSettings,
} from '../domain/mail-settings.js';

/** Total time for one attempt (connect, TLS, auth and data). */
const ATTEMPT_TIMEOUT_MS = 30_000;
/** Waits between attempts of a background send. */
const RETRY_DELAYS_MS = [5_000, 30_000];

/**
 * The SMTP server is configured in the admin and kept in the database, so the transport is
 * built for each send from those settings. The module's own transport is never used to
 * deliver: the mailer only validates and builds the message (`render`).
 */
export class SettingsOnlyTransport extends MailTransport {
  send(): Promise<MailTransportResult> {
    return Promise.reject(
      new MailError('Mail is sent with the SMTP settings saved in the admin', {
        permanent: true,
      }),
    );
  }
}

export function toTransportOptions(smtp: SmtpSettings): SmtpTransportOptions {
  return {
    host: smtp.host,
    port: smtp.port,
    secure: smtp.security === 'ssl',
    startTls: smtp.security === 'none' ? 'never' : 'required',
    auth: smtp.username
      ? { user: smtp.username, pass: smtp.password }
      : undefined,
  };
}

@Injectable()
export class SmtpMailGateway implements MailGateway {
  constructor(private readonly mailer: Mailer) {}

  async sendNow(smtp: SmtpSettings, mail: OutgoingMail): Promise<void> {
    const message = await this.render(smtp, mail);
    try {
      await this.deliver(smtp, message, 1);
    } catch (error) {
      throw mailDeliveryFailed((error as Error).message);
    }
  }

  async send(smtp: SmtpSettings, mail: OutgoingMail): Promise<void> {
    const message = await this.render(smtp, mail);
    for (let attempt = 1; ; attempt++) {
      try {
        return await this.deliver(smtp, message, attempt);
      } catch (error) {
        const permanent = error instanceof MailError && error.permanent;
        const wait = RETRY_DELAYS_MS[attempt - 1];
        if (permanent || wait === undefined) throw error;
        await sleep(wait);
      }
    }
  }

  private render(smtp: SmtpSettings, mail: OutgoingMail): Promise<MailMessage> {
    return this.mailer.render({
      from: { name: smtp.fromName, address: smtp.fromEmail },
      to: mail.to,
      replyTo: mail.replyTo,
      subject: mail.subject,
      html: mail.html,
      text: mail.text,
    });
  }

  private async deliver(
    smtp: SmtpSettings,
    message: MailMessage,
    attempt: number,
  ): Promise<void> {
    const transport = new SmtpTransport(toTransportOptions(smtp));
    try {
      await transport.send(message, {
        signal: AbortSignal.timeout(ATTEMPT_TIMEOUT_MS),
        attempt,
      });
    } finally {
      await transport.close().catch(() => undefined);
    }
  }
}

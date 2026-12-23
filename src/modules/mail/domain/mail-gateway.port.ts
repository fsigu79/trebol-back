import type { SmtpSettings } from './mail-settings.js';

/** An email ready to send. `html` is already escaped; `text` is its plain version. */
export interface OutgoingMail {
  to: string[];
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
}

/** Sends through an SMTP server. Throws `mailDeliveryFailed` (or the transport's error). */
export interface MailGateway {
  /** One attempt, fails fast: for the test email, so the admin sees the server's reason. */
  sendNow(smtp: SmtpSettings, mail: OutgoingMail): Promise<void>;
  /** With retries (the transport's backoff): for notifications sent in the background. */
  send(smtp: SmtpSettings, mail: OutgoingMail): Promise<void>;
}

export const MAIL_GATEWAY = Symbol('MAIL_GATEWAY');

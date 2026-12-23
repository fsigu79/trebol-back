import type {
  RecipientCandidate,
  SmtpSettings,
} from '../domain/mail-settings.js';
import type { MailSettingsRepository } from '../domain/mail-settings.repository.js';
import type { MailGateway, OutgoingMail } from '../domain/mail-gateway.port.js';

/** For use case tests: everything in memory, "encryption" always available unless told otherwise. */
export class InMemoryMailSettingsRepository implements MailSettingsRepository {
  available = true;
  smtp: SmtpSettings | null = null;
  candidates: RecipientCandidate[] = [];
  recipientIds: string[] = [];

  findSmtp() {
    return Promise.resolve(this.smtp ? { ...this.smtp } : null);
  }

  saveSmtp(smtp: SmtpSettings) {
    this.smtp = { ...smtp };
    return Promise.resolve();
  }

  listCandidates() {
    return Promise.resolve(
      this.candidates.map((c) => ({ ...c, roles: [...c.roles] })),
    );
  }

  listRecipientIds() {
    return Promise.resolve([...this.recipientIds]);
  }

  setRecipients(userIds: string[]) {
    this.recipientIds = [...userIds];
    return Promise.resolve();
  }
}

/** Records what would be sent; `fail` makes the next sends throw. */
export class FakeMailGateway implements MailGateway {
  readonly sent: { smtp: SmtpSettings; mail: OutgoingMail; now: boolean }[] =
    [];
  fail: Error | null = null;

  sendNow(smtp: SmtpSettings, mail: OutgoingMail) {
    return this.record(smtp, mail, true);
  }

  send(smtp: SmtpSettings, mail: OutgoingMail) {
    return this.record(smtp, mail, false);
  }

  private record(smtp: SmtpSettings, mail: OutgoingMail, now: boolean) {
    if (this.fail) return Promise.reject(this.fail);
    this.sent.push({ smtp, mail, now });
    return Promise.resolve();
  }
}

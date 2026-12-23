import type { RecipientCandidate, SmtpSettings } from './mail-settings.js';

/** Email settings storage. The adapter encrypts and decrypts; here everything is plain. */
export interface MailSettingsRepository {
  /** True when settings can be stored and read (the encryption key is configured). */
  readonly available: boolean;
  /** Null when never saved. Throws `settingsUnreadable` if it can't be decrypted. */
  findSmtp(): Promise<SmtpSettings | null>;
  saveSmtp(smtp: SmtpSettings): Promise<void>;
  /** Active users with an administrator role, by name. */
  listCandidates(): Promise<RecipientCandidate[]>;
  /** Ids of the picked recipients (they may have stopped being eligible since). */
  listRecipientIds(): Promise<string[]>;
  /** Replaces the recipients. */
  setRecipients(userIds: string[]): Promise<void>;
}

export const MAIL_SETTINGS_REPOSITORY = Symbol('MAIL_SETTINGS_REPOSITORY');

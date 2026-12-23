import { BusinessRuleError } from '../../../shared/domain/domain.error.js';
import { SUPER_ADMIN_ROLE } from '../../permissions/domain/permission-catalog.js';

/**
 * How the connection is secured: `ssl` = implicit TLS from the first byte (usually port 465);
 * `starttls` = plain connection upgraded with STARTTLS, required (usually 587); `none` = no
 * encryption (only for a server on the same machine or network).
 */
export const SMTP_SECURITY = ['ssl', 'starttls', 'none'] as const;
export type SmtpSecurity = (typeof SMTP_SECURITY)[number];

/** SMTP server and sender. Kept encrypted; the password never leaves the backend. */
export interface SmtpSettings {
  host: string;
  port: number;
  security: SmtpSecurity;
  /** Empty when the server needs no authentication. */
  username: string;
  password: string;
  fromEmail: string;
  fromName: string;
}

/** What the admin sees: everything but the password, and whether one is saved. */
export type SmtpSettingsView = Omit<SmtpSettings, 'password'> & {
  hasPassword: boolean;
};

/** What the admin sends. `password` undefined or empty keeps the saved one. */
export type SmtpSettingsInput = Omit<SmtpSettings, 'password'> & {
  password?: string;
};

/** Only users with one of these roles can receive the notification emails. */
export const RECIPIENT_ROLES: readonly string[] = [SUPER_ADMIN_ROLE, 'ADMIN'];

/** An active user who can be picked as a recipient. */
export interface RecipientCandidate {
  id: string;
  name: string;
  email: string;
  /** Names of their administrator roles, e.g. "Super administrator". */
  roles: string[];
}

export function toSmtpView(smtp: SmtpSettings | null): SmtpSettingsView | null {
  if (!smtp) return null;
  const { password, ...rest } = smtp;
  return { ...rest, hasPassword: password.length > 0 };
}

/** Merges the input with the saved settings: an empty password keeps the saved one. */
export function mergeSmtp(
  input: SmtpSettingsInput,
  saved: SmtpSettings | null,
): SmtpSettings {
  const typed = input.password ?? '';
  const password = typed.length > 0 ? typed : (saved?.password ?? '');
  const username = input.username.trim();
  return {
    host: input.host.trim(),
    port: input.port,
    security: input.security,
    username,
    // Without a user there is nothing to authenticate with.
    password: username ? password : '',
    fromEmail: input.fromEmail.trim().toLowerCase(),
    fromName: input.fromName.trim(),
  };
}

export const encryptionNotConfigured = () =>
  new BusinessRuleError(
    'Email settings are unavailable: the server has no SETTINGS_ENCRYPTION_KEY. Ask whoever manages the server to set it.',
  );

export const smtpNotConfigured = () =>
  new BusinessRuleError('Set up and save the SMTP server first.');

export const notEligibleRecipients = (ids: string[]) =>
  new BusinessRuleError(
    'Only active users with an administrator role can receive the emails.',
    {
      userIds: ids,
    },
  );

export const settingsUnreadable = () =>
  new BusinessRuleError(
    'The saved SMTP settings can no longer be read (the encryption key changed). Enter them again.',
  );

/** The SMTP server refused or couldn't be reached; the message is the server's own reason. */
export const mailDeliveryFailed = (reason: string) =>
  new BusinessRuleError(`The test email could not be sent: ${reason}`);

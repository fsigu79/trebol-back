import { z } from 'zod';
import { SMTP_SECURITY } from '../domain/mail-settings.js';

/** PUT /mail-settings/smtp. An empty or missing password keeps the saved one. */
export const smtpSettingsSchema = z.strictObject({
  host: z
    .string()
    .trim()
    .min(1, 'Server is required')
    .max(255)
    .regex(
      /^[a-zA-Z0-9.-]+$/,
      'Enter a host name or IP, e.g. smtp.example.com',
    ),
  port: z
    .number()
    .int('Invalid port')
    .min(1, 'Invalid port')
    .max(65535, 'Invalid port'),
  security: z.enum(SMTP_SECURITY),
  username: z.string().trim().max(255),
  password: z.string().max(500).optional(),
  fromEmail: z.email('Invalid sender email').max(255),
  fromName: z.string().trim().min(1, 'Sender name is required').max(100),
});
export type SmtpSettingsBody = z.infer<typeof smtpSettingsSchema>;

/** PUT /mail-settings/recipients: every user who must receive the emails. */
export const mailRecipientsSchema = z.strictObject({
  userIds: z.array(z.uuid('Invalid user id')).max(100),
});
export type MailRecipientsBody = z.infer<typeof mailRecipientsSchema>;

import { describe, expect, it } from 'vitest';
import { BusinessRuleError } from '../../../shared/domain/domain.error.js';
import {
  FakeMailGateway,
  InMemoryMailSettingsRepository,
} from '../testing/in-memory-mail-settings.repository.js';
import type { SmtpSettingsInput } from '../domain/mail-settings.js';
import {
  GetMailSettingsUseCase,
  NotifyAdministratorsUseCase,
  SendTestMailUseCase,
  UpdateMailRecipientsUseCase,
  UpdateSmtpSettingsUseCase,
} from './mail-settings.use-cases.js';

const ANA = '11111111-1111-4111-8111-111111111111';
const LUIS = '22222222-2222-4222-8222-222222222222';
const MARKETING = '33333333-3333-4333-8333-333333333333';

function setup() {
  const repo = new InMemoryMailSettingsRepository();
  repo.candidates = [
    {
      id: ANA,
      name: 'Ana Admin',
      email: 'ana@trebol.test',
      roles: ['Super administrator'],
    },
    {
      id: LUIS,
      name: 'Luis Admin',
      email: 'luis@trebol.test',
      roles: ['Administrator'],
    },
  ];
  const gateway = new FakeMailGateway();
  return {
    repo,
    gateway,
    get: new GetMailSettingsUseCase(repo),
    saveSmtp: new UpdateSmtpSettingsUseCase(repo),
    saveRecipients: new UpdateMailRecipientsUseCase(repo),
    test: new SendTestMailUseCase(repo, gateway),
    notify: new NotifyAdministratorsUseCase(repo, gateway),
  };
}

const smtp = (
  overrides: Partial<SmtpSettingsInput> = {},
): SmtpSettingsInput => ({
  host: ' smtp.example.com ',
  port: 587,
  security: 'starttls',
  username: 'mailer@example.com',
  password: 's3cret',
  fromEmail: 'Quotes@Example.com',
  fromName: 'Trébol Roses',
  ...overrides,
});

describe('Email settings', () => {
  it('never returns the password, only whether one is saved', async () => {
    const { saveSmtp, get, repo } = setup();
    const view = await saveSmtp.execute(smtp());

    expect(view).not.toHaveProperty('password');
    expect(view).toMatchObject({
      host: 'smtp.example.com',
      fromEmail: 'quotes@example.com',
      hasPassword: true,
    });
    expect(repo.smtp?.password).toBe('s3cret');
    expect((await get.execute()).smtp).not.toHaveProperty('password');
  });

  it('keeps the saved password when none is typed, and drops it without a user', async () => {
    const { saveSmtp, repo } = setup();
    await saveSmtp.execute(smtp());
    await saveSmtp.execute(smtp({ password: '', host: 'mail.example.com' }));
    expect(repo.smtp).toMatchObject({
      host: 'mail.example.com',
      password: 's3cret',
    });

    await saveSmtp.execute(smtp({ password: 'n3w' }));
    expect(repo.smtp?.password).toBe('n3w');

    expect(
      await saveSmtp.execute(smtp({ username: '', password: undefined })),
    ).toMatchObject({ hasPassword: false });
  });

  it('without the encryption key, nothing can be saved or sent', async () => {
    const { repo, saveSmtp, test, get } = setup();
    repo.available = false;
    await expect(saveSmtp.execute(smtp())).rejects.toThrow(
      /SETTINGS_ENCRYPTION_KEY/,
    );
    await expect(test.execute('ana@trebol.test')).rejects.toThrow(
      BusinessRuleError,
    );
    expect(await get.execute()).toMatchObject({ available: false, smtp: null });
  });

  it('only active administrators can be recipients', async () => {
    const { saveRecipients, get } = setup();
    await saveRecipients.execute([ANA, ANA]);
    const view = await get.execute();
    expect(view.recipients.map((r) => [r.id, r.selected])).toEqual([
      [ANA, true],
      [LUIS, false],
    ]);

    await expect(
      saveRecipients.execute([LUIS, MARKETING]),
    ).rejects.toMatchObject({
      details: { userIds: [MARKETING] },
    });
    expect(
      (await get.execute()).recipients.find((r) => r.id === LUIS)?.selected,
    ).toBe(false);
  });

  it('test email: requires saved settings and goes out at once', async () => {
    const { test, saveSmtp, gateway } = setup();
    await expect(test.execute('ana@trebol.test')).rejects.toThrow(
      /SMTP server first/,
    );

    await saveSmtp.execute(smtp());
    expect(await test.execute('ana@trebol.test')).toEqual({
      sentTo: 'ana@trebol.test',
    });
    expect(gateway.sent).toHaveLength(1);
    expect(gateway.sent[0]).toMatchObject({
      now: true,
      mail: { to: ['ana@trebol.test'] },
    });
  });

  it('notifies only the picked recipients that are still administrators', async () => {
    const { notify, saveSmtp, repo, gateway } = setup();
    const mail = { subject: 'New quote request TR-00001', html: '<p>Hi</p>' };

    // Nothing configured: skipped, without throwing.
    expect(await notify.execute(mail)).toEqual({ sent: false, recipients: 0 });
    await saveSmtp.execute(smtp());
    expect(await notify.execute(mail)).toEqual({ sent: false, recipients: 0 });

    // MARKETING was picked once but is no longer an administrator: left out.
    repo.recipientIds = [ANA, LUIS, MARKETING];
    expect(await notify.execute(mail)).toEqual({ sent: true, recipients: 2 });
    expect(gateway.sent[0].mail.to).toEqual([
      'ana@trebol.test',
      'luis@trebol.test',
    ]);
    expect(gateway.sent[0].now).toBe(false);

    gateway.fail = new Error('connection refused');
    expect(await notify.execute(mail)).toEqual({ sent: false, recipients: 0 });
  });
});

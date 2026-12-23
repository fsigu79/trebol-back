/**
 * Email settings E2E: the real app (guards, validation, the @nestjs/mail SMTP client) with an
 * in-memory repository and a minimal SMTP server on localhost that records what it receives.
 */
import { createServer, type Server, type Socket } from 'node:net';
import type { AddressInfo } from 'node:net';
import type { INestApplication } from '@nestjs/common';
import { SessionService } from '@nestjs/authentication';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { AuthUser } from '../src/modules/auth/domain/auth-user.js';
import { InMemoryMailSettingsRepository } from '../src/modules/mail/testing/in-memory-mail-settings.repository.js';
import {
  InMemoryProductCatalog,
  InMemoryQuoteRequestRepository,
} from '../src/modules/quote-requests/testing/in-memory-quote-request.repository.js';

Object.assign(process.env, {
  NODE_ENV: 'test',
  DATABASE_URL: 'postgresql://e2e:e2e@127.0.0.1:1/e2e', // never used: there are no real queries
  ADMIN_URL: 'https://admin.test',
});

const { AppModule } = await import('../src/app.module.js');
const { configureApp } = await import('../src/app.setup.js');
const { AUTH_USER_REPOSITORY } =
  await import('../src/modules/auth/domain/auth-user.repository.js');
const { DrizzleSessionStore } =
  await import('../src/modules/auth/infrastructure/drizzle-session.store.js');
const { MAIL_SETTINGS_REPOSITORY } =
  await import('../src/modules/mail/domain/mail-settings.repository.js');
const { QUOTE_REQUEST_REPOSITORY } =
  await import('../src/modules/quote-requests/domain/quote-request.repository.js');
const { PRODUCT_CATALOG } =
  await import('../src/modules/quote-requests/domain/product-catalog.port.js');

interface ReceivedMail {
  auth: string | null;
  from: string;
  to: string[];
  data: string;
}

/** Just enough SMTP (EHLO, AUTH PLAIN, MAIL, RCPT, DATA, QUIT), without TLS. */
function fakeSmtpServer(received: ReceivedMail[]): Server {
  return createServer((socket: Socket) => {
    let buffer = '';
    let inData = false;
    let mail: ReceivedMail = { auth: null, from: '', to: [], data: '' };
    const reply = (line: string) => socket.write(`${line}\r\n`);
    reply('220 fake.smtp ESMTP');
    socket.on('data', (chunk) => {
      buffer += chunk.toString('utf8');
      for (;;) {
        if (inData) {
          const end = buffer.indexOf('\r\n.\r\n');
          if (end < 0) return;
          mail.data = buffer.slice(0, end);
          buffer = buffer.slice(end + 5);
          inData = false;
          received.push(mail);
          mail = { auth: mail.auth, from: '', to: [], data: '' };
          reply('250 2.0.0 queued');
          continue;
        }
        const eol = buffer.indexOf('\r\n');
        if (eol < 0) return;
        const line = buffer.slice(0, eol);
        buffer = buffer.slice(eol + 2);
        const command = line.slice(0, 4).toUpperCase();
        if (command === 'EHLO')
          socket.write('250-fake.smtp\r\n250-AUTH PLAIN\r\n250 8BITMIME\r\n');
        else if (command === 'AUTH') {
          mail.auth = Buffer.from(line.split(' ')[2] ?? '', 'base64').toString(
            'utf8',
          );
          reply('235 2.7.0 ok');
        } else if (command === 'MAIL') {
          mail.from = line;
          reply('250 ok');
        } else if (command === 'RCPT') {
          mail.to.push(line);
          reply('250 ok');
        } else if (command === 'DATA') {
          inData = true;
          reply('354 go ahead');
        } else if (command === 'QUIT') {
          reply('221 bye');
          socket.end();
        } else reply('250 ok');
      }
    });
  });
}

const user = (n: number, roles: string[], permissions: string[]): AuthUser => ({
  id: `00000000-0000-4000-8000-00000000000${n}`,
  email: `u${n}@trebol.local`,
  firstName: 'E2E',
  lastName: String(n),
  avatarUrl: null,
  roles,
  permissions,
});
const USERS: Record<string, AuthUser> = {
  admin: user(1, ['SUPER_ADMIN'], []),
  viewer: user(2, ['MARKETING'], ['mail.read']),
  nobody: user(3, ['MARKETING'], []),
};

describe('Email settings (e2e)', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  let smtpServer: Server;
  let smtpPort: number;
  const received: ReceivedMail[] = [];
  const repo = new InMemoryMailSettingsRepository();
  const catalog = new InMemoryProductCatalog().add({
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Freedom Rose',
    slug: 'freedom-rose',
    categoryName: 'Fresh-Cut Roses',
  });
  const token: Record<string, string> = {};
  const auth = (who: string) => ({ Cookie: token[who] });
  const BASE = '/api/mail-settings';
  const smtp = () => ({
    host: '127.0.0.1',
    port: smtpPort,
    security: 'none',
    username: 'mailer',
    password: 's3cret',
    fromEmail: 'quotes@trebol.test',
    fromName: 'Trébol Roses',
  });

  beforeAll(async () => {
    smtpServer = fakeSmtpServer(received);
    await new Promise<void>((resolve) =>
      smtpServer.listen(0, '127.0.0.1', resolve),
    );
    smtpPort = (smtpServer.address() as AddressInfo).port;

    repo.candidates = [
      {
        id: USERS.admin.id,
        name: 'E2E 1',
        email: USERS.admin.email,
        roles: ['Super administrator'],
      },
    ];
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MAIL_SETTINGS_REPOSITORY)
      .useValue(repo)
      .overrideProvider(QUOTE_REQUEST_REPOSITORY)
      .useValue(new InMemoryQuoteRequestRepository())
      .overrideProvider(PRODUCT_CATALOG)
      .useValue(catalog)
      .overrideProvider(AUTH_USER_REPOSITORY)
      .useValue({
        findActiveById: async (uid: string) =>
          Object.values(USERS).find((u) => u.id === uid) ?? null,
      })
      .overrideProvider(DrizzleSessionStore)
      .useValue({})
      .compile();
    app = moduleRef.createNestApplication({ logger: false });
    configureApp(app);
    await app.init();
    http = request(app.getHttpServer());
    const sessions = app.get(SessionService);
    for (const [name, u] of Object.entries(USERS)) {
      token[name] = (await sessions.create(u.id)).cookie.split(';')[0];
    }
  });

  afterAll(async () => {
    await app?.close();
    await new Promise((resolve) => smtpServer?.close(resolve));
  });

  it('requires a session (401) and the permissions (403)', async () => {
    await http.get(BASE).expect(401);
    await http.get(BASE).set(auth('nobody')).expect(403);
    await http.get(BASE).set(auth('viewer')).expect(200);
    await http.put(`${BASE}/smtp`).set(auth('viewer')).send(smtp()).expect(403);
    await http
      .put(`${BASE}/recipients`)
      .set(auth('viewer'))
      .send({ userIds: [] })
      .expect(403);
    await http.post(`${BASE}/test`).set(auth('viewer')).expect(403);
  });

  it('validates the SMTP settings (400)', async () => {
    await http
      .put(`${BASE}/smtp`)
      .set(auth('admin'))
      .send({ ...smtp(), port: 0 })
      .expect(400);
    await http
      .put(`${BASE}/smtp`)
      .set(auth('admin'))
      .send({ ...smtp(), security: 'tls' })
      .expect(400);
    await http
      .put(`${BASE}/smtp`)
      .set(auth('admin'))
      .send({ ...smtp(), host: 'smtp example' })
      .expect(400);
    await http
      .put(`${BASE}/smtp`)
      .set(auth('admin'))
      .send({ ...smtp(), fromEmail: 'nope' })
      .expect(400);
  });

  it('saves the SMTP server and never returns the password', async () => {
    const res = await http
      .put(`${BASE}/smtp`)
      .set(auth('admin'))
      .send(smtp())
      .expect(200);
    expect(res.body).not.toHaveProperty('password');
    expect(res.body).toMatchObject({ host: '127.0.0.1', hasPassword: true });

    const view = await http.get(BASE).set(auth('admin')).expect(200);
    expect(JSON.stringify(view.body)).not.toContain('s3cret');
    expect(view.body).toMatchObject({
      available: true,
      smtp: { hasPassword: true },
    });
  });

  it('only administrators can be recipients (422)', async () => {
    await http
      .put(`${BASE}/recipients`)
      .set(auth('admin'))
      .send({ userIds: [USERS.viewer.id] })
      .expect(422);
    await http
      .put(`${BASE}/recipients`)
      .set(auth('admin'))
      .send({ userIds: [USERS.admin.id] })
      .expect(204);
    const view = await http.get(BASE).set(auth('admin')).expect(200);
    expect(view.body.recipients).toEqual([
      expect.objectContaining({
        id: USERS.admin.id,
        selected: true,
        roles: ['Super administrator'],
      }),
    ]);
  });

  it('sends a test email to the signed-in user through the SMTP server', async () => {
    const res = await http.post(`${BASE}/test`).set(auth('admin')).expect(200);
    expect(res.body).toEqual({ sentTo: USERS.admin.email });
    const mail = received.at(-1)!;
    expect(mail.auth).toBe('\0mailer\0s3cret');
    expect(mail.from).toContain('quotes@trebol.test');
    expect(mail.to.join()).toContain(USERS.admin.email);
    expect(mail.data).toContain('Subject: =?');
  });

  it('a server that refuses shows its reason (422)', async () => {
    await http
      .put(`${BASE}/smtp`)
      .set(auth('admin'))
      .send({ ...smtp(), port: 1 })
      .expect(200);
    const res = await http.post(`${BASE}/test`).set(auth('admin')).expect(422);
    expect(res.body.message).toMatch(/^The test email could not be sent: /);
    await http
      .put(`${BASE}/smtp`)
      .set(auth('admin'))
      .send({ ...smtp(), password: '' })
      .expect(200);
  });

  it('emails each new quote request to the recipients, with a link to the admin', async () => {
    const before = received.length;
    const res = await http
      .post('/api/quote-requests')
      .send({
        firstName: 'Jane',
        lastName: 'Doe',
        company: 'Bloom & Co',
        email: 'jane@bloom.co',
        country: 'US',
        phone: '+13055550123',
        importsFromEcuador: true,
        message: null,
        productIds: ['11111111-1111-4111-8111-111111111111'],
      })
      .expect(201);

    await vi.waitFor(() => expect(received.length).toBe(before + 1), {
      timeout: 5000,
    });
    const mail = received.at(-1)!;
    expect(mail.auth).toBe('\0mailer\0s3cret'); // the saved password was kept
    expect(mail.to.join()).toContain(USERS.admin.email);
    expect(mail.data).toContain('Reply-To: jane@bloom.co');
    // Quoted-printable: long lines are split with a soft break ("=" at the end of the line).
    expect(mail.data.replace(/=\r\n/g, '')).toContain(
      `https://admin.test/quote-requests/${res.body.id}`,
    );
  });
});

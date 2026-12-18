/**
 * FAQ page E2E: the real app (guards, validation, image upload and serving),
 * with the in-memory repository instead of PostgreSQL.
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { INestApplication } from '@nestjs/common';
import { SessionService } from '@nestjs/authentication';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { AuthUser } from '../src/modules/auth/domain/auth-user.js';
import { InMemoryFaqPageRepository } from '../src/modules/site-content/testing/in-memory-faq-page.repository.js';

const storageRoot = mkdtempSync(join(tmpdir(), 'trebol-e2e-faq-'));
Object.assign(process.env, {
  NODE_ENV: 'test',
  DATABASE_URL: 'postgresql://e2e:e2e@127.0.0.1:1/e2e', // never used: there are no real queries
  APP_URL: 'http://api.test',
  STORAGE_ROOT: storageRoot,
});

const { AppModule } = await import('../src/app.module.js');
const { configureApp } = await import('../src/app.setup.js');
const { AUTH_USER_REPOSITORY } = await import('../src/modules/auth/domain/auth-user.repository.js');
const { DrizzleSessionStore } = await import(
  '../src/modules/auth/infrastructure/drizzle-session.store.js'
);
const { FAQ_PAGE_REPOSITORY } = await import(
  '../src/modules/site-content/domain/faq-page.repository.js'
);

/** Valid 1×1 PNG. */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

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
  viewer: user(2, ['VENTAS'], ['users.read']),
};

describe('FAQ page (e2e)', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  const token: Record<string, string> = {};
  const auth = (who: string) => ({ Cookie: token[who] });
  const BASE = '/api/site/faq';
  let body: Record<string, any>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(FAQ_PAGE_REPOSITORY)
      .useValue(new InMemoryFaqPageRepository())
      .overrideProvider(AUTH_USER_REPOSITORY)
      .useValue({
        findActiveById: async (uid: string) => Object.values(USERS).find((u) => u.id === uid) ?? null,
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
    rmSync(storageRoot, { recursive: true, force: true });
  });

  it('public GET: default content', async () => {
    const res = await http.get(BASE).expect(200);
    expect(res.body.banner.title).toBe('Frequently Asked Questions');
    expect(res.body.sections).toHaveLength(4);
    expect(res.body.bannerImageUrl).toBeNull();
    const { bannerImageUrl: _b, updatedAt: _u, ...rest } = res.body;
    body = rest;
  });

  it('editing requires a session (401) and permission (403)', async () => {
    await http.put(BASE).send(body).expect(401);
    await http.put(BASE).set(auth('viewer')).send(body).expect(403);
    await http.post(`${BASE}/banner-image`).set(auth('viewer')).attach('image', PNG, 'a.png').expect(403);
    await http.delete(`${BASE}/banner-image`).set(auth('viewer')).expect(403);
  });

  it('validates the body (400) and the repeated questions (422)', async () => {
    await http.put(BASE).set(auth('admin')).send({ ...body, sections: [] }).expect(400);
    await http.put(BASE).set(auth('admin')).send({ ...body, closing: { ...body.closing, ctaLabel: '' } }).expect(400);
    await http.put(BASE).set(auth('admin')).send({ ...body, extra: true }).expect(400);
    const twice = { title: 'Twice', items: [{ question: 'Same?', answer: 'A' }, { question: 'same', answer: 'B' }] };
    const res = await http.put(BASE).set(auth('admin')).send({ ...body, sections: [twice] }).expect(422);
    expect(JSON.stringify(res.body)).toContain('repeated');
  });

  it('edits texts, uploads the banner and removes it', async () => {
    const saved = await http.put(BASE).set(auth('admin')).send({ ...body, banner: { title: 'FAQ E2E', subtitle: '' } }).expect(200);
    expect(saved.body.banner.title).toBe('FAQ E2E');

    await http.post(`${BASE}/banner-image`).set(auth('admin')).attach('image', Buffer.from('hello'), 'x.png').expect(415);
    const image = await http.post(`${BASE}/banner-image`).set(auth('admin')).attach('image', PNG, 'b.png').expect(200);
    const url = image.body.bannerImageUrl;
    expect(url).toMatch(/^http:\/\/api\.test\/media\/site\/faq\/[a-f0-9-]{36}\.png$/);
    expect(image.body.banner.title).toBe('FAQ E2E');
    await http.get(new URL(url).pathname).expect(200);

    const pub = await http.get(BASE).expect(200);
    expect(pub.body.bannerImageUrl).toBe(url);

    await http.delete(`${BASE}/banner-image`).set(auth('admin')).expect(200);
    await http.get(new URL(url).pathname).expect(404);
  });
});

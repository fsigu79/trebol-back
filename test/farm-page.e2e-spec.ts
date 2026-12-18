/**
 * Our Farm page E2E: the real app (guards, validation, image upload and serving),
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
import { InMemoryFarmPageRepository } from '../src/modules/site-content/testing/in-memory-farm-page.repository.js';

const storageRoot = mkdtempSync(join(tmpdir(), 'trebol-e2e-farm-'));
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
const { FARM_PAGE_REPOSITORY } = await import(
  '../src/modules/site-content/domain/farm-page.repository.js'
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

describe('Our Farm page (e2e)', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  const token: Record<string, string> = {};
  const auth = (who: string) => ({ Cookie: token[who] });
  const BASE = '/api/site/farm';
  // The admin sends back what it got, without images and with the videos' ids.
  let body: Record<string, any>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(FARM_PAGE_REPOSITORY)
      .useValue(new InMemoryFarmPageRepository())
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
    expect(res.body.banner.title).toBe('Our Farm');
    expect(res.body.images.banner).toBeNull();
    expect(res.body.videos.items).toHaveLength(3);
    const { images: _i, updatedAt: _u, ...rest } = res.body;
    body = {
      ...rest,
      videos: { ...rest.videos, items: rest.videos.items.map(({ id, title, url }: Record<string, string>) => ({ id, title, url })) },
    };
  });

  it('editing requires a session (401) and permission (403)', async () => {
    await http.put(BASE).send(body).expect(401);
    await http.put(BASE).set(auth('viewer')).send(body).expect(403);
    await http.post(`${BASE}/images/banner`).set(auth('viewer')).attach('image', PNG, 'a.png').expect(403);
    await http.delete(`${BASE}/images/banner`).expect(401);
  });

  it('validates the body (400) and the links (422)', async () => {
    await http.put(BASE).set(auth('admin')).send({ ...body, pillars: body.pillars.slice(0, 2) }).expect(400);
    await http.put(BASE).set(auth('admin')).send({ ...body, stats: [] }).expect(400);
    await http.put(BASE).set(auth('admin')).send({ ...body, extra: true }).expect(400);
    await http
      .put(BASE)
      .set(auth('admin'))
      .send({ ...body, videos: { ...body.videos, channel: { label: 'X', url: 'javascript:x' } } })
      .expect(422);
    await http.delete(`${BASE}/images/logo`).set(auth('admin')).expect(400);
  });

  it('edits texts, uploads images and thumbnails, and removes them', async () => {
    const saved = await http
      .put(BASE)
      .set(auth('admin'))
      .send({ ...body, banner: { title: 'Our Farm E2E', subtitle: '' } })
      .expect(200);
    expect(saved.body.banner).toEqual({ title: 'Our Farm E2E', subtitle: '' });

    await http.post(`${BASE}/images/banner`).set(auth('admin')).attach('image', Buffer.from('hello'), 'x.png').expect(415);
    await http.post(`${BASE}/images/logo`).set(auth('admin')).attach('image', PNG, 'x.png').expect(404);
    const image = await http.post(`${BASE}/images/story-main`).set(auth('admin')).attach('image', PNG, 'm.png').expect(200);
    const imageUrl = image.body.images['story-main'];
    expect(imageUrl).toMatch(/^http:\/\/api\.test\/media\/site\/farm\/images\/[a-f0-9-]{36}\.png$/);
    expect(image.body.banner.title).toBe('Our Farm E2E');
    await http.get(new URL(imageUrl).pathname).expect(200);

    const videoId = saved.body.videos.items[0].id;
    const thumb = await http.post(`${BASE}/videos/${videoId}/thumbnail`).set(auth('admin')).attach('image', PNG, 't.png').expect(200);
    const thumbUrl = thumb.body.videos.items[0].thumbnailUrl;
    expect(thumbUrl).toMatch(/\/media\/site\/farm\/videos\/[a-f0-9-]{36}\.png$/);
    await http.post(`${BASE}/videos/00000000-0000-4000-8000-000000000999/thumbnail`).set(auth('admin')).attach('image', PNG, 't.png').expect(404);

    const pub = await http.get(BASE).expect(200);
    expect(pub.body.images['story-main']).toBe(imageUrl);
    expect(pub.body.videos.items[0].thumbnailUrl).toBe(thumbUrl);

    await http.delete(`${BASE}/images/story-main`).set(auth('admin')).expect(200);
    await http.get(new URL(imageUrl).pathname).expect(404);

    // Removing the video from the list deletes its thumbnail.
    await http
      .put(BASE)
      .set(auth('admin'))
      .send({ ...body, videos: { ...body.videos, items: body.videos.items.slice(1) } })
      .expect(200);
    await http.get(new URL(thumbUrl).pathname).expect(404);
  });
});

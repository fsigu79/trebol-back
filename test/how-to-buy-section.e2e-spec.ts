/**
 * E2E de la sección "How to buy": la app real (guards, validación, subida y servido de la imagen),
 * con el repositorio en memoria en lugar de PostgreSQL.
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { INestApplication } from '@nestjs/common';
import { TokenService } from '@nestjs/authentication';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { AuthUser } from '../src/modules/auth/domain/auth-user.js';
import { InMemoryHowToBuySectionRepository } from '../src/modules/site-content/testing/in-memory-how-to-buy-section.repository.js';

const storageRoot = mkdtempSync(join(tmpdir(), 'trebol-e2e-how-to-buy-'));
Object.assign(process.env, {
  NODE_ENV: 'test',
  DATABASE_URL: 'postgresql://e2e:e2e@127.0.0.1:1/e2e', // nunca se usa: no hay consultas reales
  JWT_SECRET: 'e2e-secret-de-al-menos-treinta-y-dos-caracteres',
  APP_URL: 'http://api.test',
  STORAGE_ROOT: storageRoot,
  AUTH_DEV_BYPASS: 'false', // las pruebas de permisos no deben heredar el acceso directo del .env
});

const { AppModule } = await import('../src/app.module.js');
const { configureApp } = await import('../src/app.setup.js');
const { AUTH_USER_REPOSITORY } = await import('../src/modules/auth/domain/auth-user.repository.js');
const { DrizzleRefreshTokenStore } = await import(
  '../src/modules/auth/infrastructure/drizzle-refresh-token.store.js'
);
const { HOW_TO_BUY_SECTION_REPOSITORY } = await import(
  '../src/modules/site-content/domain/how-to-buy-section.repository.js'
);

/** PNG 1×1 válido. */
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

describe('How to buy del home (e2e)', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  const token: Record<string, string> = {};
  const auth = (who: string) => ({ Authorization: `Bearer ${token[who]}` });
  const BASE = '/api/site/home/how-to-buy';
  const body = {
    title: 'Three Ways to Order',
    text: 'Pick the path that fits you.',
    cta: { label: 'Talk to Sales', href: '/contact' },
    items: [
      { title: 'I Already Import', text: 'Send your details.' },
      { title: 'I Am New', text: 'We connect you with forwarders.' },
      { title: 'I Am a Distributor', text: 'Ask for volume pricing.' },
    ],
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(HOW_TO_BUY_SECTION_REPOSITORY)
      .useValue(new InMemoryHowToBuySectionRepository())
      .overrideProvider(AUTH_USER_REPOSITORY)
      .useValue({
        findActiveById: async (uid: string) => Object.values(USERS).find((u) => u.id === uid) ?? null,
      })
      .overrideProvider(DrizzleRefreshTokenStore)
      .useValue({})
      .compile();
    app = moduleRef.createNestApplication({ logger: false });
    configureApp(app);
    await app.init();
    http = request(app.getHttpServer());
    const tokens = app.get(TokenService);
    for (const [name, u] of Object.entries(USERS)) {
      token[name] = (await tokens.issue(u.id, { method: 'password' })).accessToken;
    }
  });

  afterAll(async () => {
    await app?.close();
    rmSync(storageRoot, { recursive: true, force: true });
  });

  it('GET público: contenido por defecto', async () => {
    const res = await http.get(BASE).expect(200);
    expect(res.body).toMatchObject({ title: 'Two Paths to Your First Order', imageUrl: null });
    expect(res.body.items.map((i: { title: string }) => i.title)).toEqual([
      'I Already Import From Ecuador',
      "I'm New to Importing",
    ]);
  });

  it('editar exige sesión (401) y permiso (403)', async () => {
    await http.put(BASE).send(body).expect(401);
    await http.put(BASE).set(auth('viewer')).send(body).expect(403);
    await http.post(`${BASE}/image`).set(auth('viewer')).attach('image', PNG, 'a.png').expect(403);
  });

  it('valida el cuerpo (400) y bloquea enlaces peligrosos (422)', async () => {
    await http.put(BASE).set(auth('admin')).send({ ...body, title: '' }).expect(400);
    await http.put(BASE).set(auth('admin')).send({ ...body, items: [] }).expect(400);
    const five = Array.from({ length: 5 }, (_, i) => ({ title: `C${i}`, text: 'x' }));
    await http.put(BASE).set(auth('admin')).send({ ...body, items: five }).expect(400);
    await http.put(BASE).set(auth('admin')).send({ ...body, cta: { label: 'X', href: 'javascript:x' } }).expect(422);
  });

  it('edita el contenido, sube la imagen y la quita', async () => {
    const saved = await http.put(BASE).set(auth('admin')).send(body).expect(200);
    expect(saved.body.items).toHaveLength(3);
    await http.post(`${BASE}/image`).set(auth('admin')).attach('image', Buffer.from('hola'), 'x.png').expect(415);
    const withImage = await http.post(`${BASE}/image`).set(auth('admin')).attach('image', PNG, 'fondo.png').expect(200);
    expect(withImage.body).toMatchObject({ title: 'Three Ways to Order', cta: { href: '/contact' } });
    expect(withImage.body.items[2].title).toBe('I Am a Distributor');
    expect(withImage.body.imageUrl).toMatch(/^http:\/\/api\.test\/media\/site\/home\/how-to-buy\/[a-f0-9-]{36}\.png$/);
    const path = new URL(withImage.body.imageUrl).pathname;
    await http.get(path).expect(200);

    const pub = await http.get(BASE).expect(200);
    expect(pub.body.imageUrl).toBe(withImage.body.imageUrl);

    const removed = await http.delete(`${BASE}/image`).set(auth('admin')).expect(200);
    expect(removed.body.imageUrl).toBeNull();
    await http.get(path).expect(404);
  });
});

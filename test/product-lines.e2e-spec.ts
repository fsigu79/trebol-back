/**
 * E2E de "Explore Our Product Lines": la app real (guards, validación, subida y servido
 * de imágenes), con repositorios en memoria en lugar de PostgreSQL.
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { INestApplication } from '@nestjs/common';
import { TokenService } from '@nestjs/authentication';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { AuthUser } from '../src/modules/auth/domain/auth-user.js';
import {
  InMemoryProductLineRepository,
  InMemoryProductLinesHeaderRepository,
} from '../src/modules/site-content/testing/in-memory-product-line.repository.js';

const storageRoot = mkdtempSync(join(tmpdir(), 'trebol-e2e-lines-'));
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
const { PRODUCT_LINE_REPOSITORY, PRODUCT_LINES_HEADER_REPOSITORY } = await import(
  '../src/modules/site-content/domain/product-line.repository.js'
);

/** PNG 1×1 válido. */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

const USERS: Record<string, AuthUser> = {
  admin: {
    id: '00000000-0000-4000-8000-000000000001',
    email: 'admin@trebol.local',
    firstName: 'Admin',
    lastName: 'E2E',
    avatarUrl: null,
    roles: ['SUPER_ADMIN'],
    permissions: [],
  },
  viewer: {
    id: '00000000-0000-4000-8000-000000000002',
    email: 'viewer@trebol.local',
    firstName: 'Viewer',
    lastName: 'E2E',
    avatarUrl: null,
    roles: ['VENTAS'],
    permissions: ['users.read'],
  },
};

describe('Product lines del home (e2e)', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  const lines = new InMemoryProductLineRepository();
  const token: Record<string, string> = {};
  const BASE = '/api/site/home/product-lines';
  const body = (name: string, isActive = true) => ({ name, href: '/catalog', linkLabel: 'View products', isActive });
  const auth = (who: string) => ({ Authorization: `Bearer ${token[who]}` });
  const ids: string[] = [];

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PRODUCT_LINE_REPOSITORY)
      .useValue(lines)
      .overrideProvider(PRODUCT_LINES_HEADER_REPOSITORY)
      .useValue(new InMemoryProductLinesHeaderRepository())
      .overrideProvider(AUTH_USER_REPOSITORY)
      .useValue({
        findActiveById: async (id: string) => Object.values(USERS).find((u) => u.id === id) ?? null,
      })
      .overrideProvider(DrizzleRefreshTokenStore)
      .useValue({})
      .compile();
    app = moduleRef.createNestApplication({ logger: false });
    configureApp(app);
    await app.init();
    http = request(app.getHttpServer());
    const tokens = app.get(TokenService);
    for (const [name, user] of Object.entries(USERS)) {
      token[name] = (await tokens.issue(user.id, { method: 'password' })).accessToken;
    }
  });

  afterAll(async () => {
    await app?.close();
    rmSync(storageRoot, { recursive: true, force: true });
  });

  it('GET público: título por defecto y sin líneas', async () => {
    const res = await http.get(BASE).expect(200);
    expect(res.body).toEqual({ title: 'Explore Our Product Lines', text: expect.any(String), lines: [] });
  });

  it('escribir exige sesión (401) y el permiso (403)', async () => {
    await http.post(`${BASE}/lines`).send(body('X')).expect(401);
    await http.post(`${BASE}/lines`).set(auth('viewer')).send(body('X')).expect(403);
    await http.put(`${BASE}/header`).set(auth('viewer')).send({ title: 'T', text: 'X' }).expect(403);
    await http.get(`${BASE}/lines`).set(auth('viewer')).expect(403);
    expect(lines.lines.size).toBe(0);
  });

  it('crea hasta 4 líneas; la quinta da 422', async () => {
    for (const name of ['Fresh-Cut Roses', 'Tinted Roses', 'Bouquets', 'Flowers & Greenery']) {
      const res = await http.post(`${BASE}/lines`).set(auth('admin')).send(body(name)).expect(201);
      ids.push(res.body.id);
    }
    const res = await http.post(`${BASE}/lines`).set(auth('admin')).send(body('Quinta')).expect(422);
    expect(res.body.message).toMatch(/hasta 4/);
  });

  it('valida el cuerpo (400) y bloquea enlaces peligrosos (422)', async () => {
    await http.post(`${BASE}/lines`).set(auth('admin')).send({ ...body('X'), name: '' }).expect(400);
    await http.put(`${BASE}/lines/${ids[0]}`).set(auth('admin')).send({ ...body('X'), href: 'javascript:alert(1)' }).expect(422);
  });

  it('edita título de la sección, una línea y su estado', async () => {
    await http.put(`${BASE}/header`).set(auth('admin')).send({ title: 'Our Lines', text: 'Everything for your box.' }).expect(200);
    await http.put(`${BASE}/lines/${ids[1]}`).set(auth('admin')).send({ ...body('Tinted Roses'), href: '/catalog/tinted' }).expect(200);
    await http.put(`${BASE}/lines/${ids[3]}`).set(auth('admin')).send(body('Flowers & Greenery', false)).expect(200);

    const pub = await http.get(BASE).expect(200);
    expect(pub.body.title).toBe('Our Lines');
    expect(pub.body.lines.map((l: { name: string }) => l.name)).toEqual(['Fresh-Cut Roses', 'Tinted Roses', 'Bouquets']);
    expect(pub.body.lines[1].href).toBe('/catalog/tinted');
  });

  it('sube la imagen de una línea y la sirve en /media; rechaza no-imágenes', async () => {
    await http.post(`${BASE}/lines/${ids[0]}/image`).set(auth('admin')).attach('image', Buffer.from('hola'), 'x.png').expect(415);
    const res = await http.post(`${BASE}/lines/${ids[0]}/image`).set(auth('admin')).attach('image', PNG, 'rosas.png').expect(200);
    expect(res.body.imageUrl).toMatch(/^http:\/\/api\.test\/media\/site\/home\/product-lines\/[a-f0-9-]{36}\.png$/);
    const img = await http.get(new URL(res.body.imageUrl).pathname).expect(200);
    expect(img.headers['cross-origin-resource-policy']).toBe('cross-origin');
  });

  it('reordena y borra (con su imagen)', async () => {
    const reordered = await http.put(`${BASE}/order`).set(auth('admin')).send({ ids: [ids[2], ids[0], ids[1], ids[3]] }).expect(200);
    expect(reordered.body.map((l: { name: string }) => l.name)).toEqual(['Bouquets', 'Fresh-Cut Roses', 'Tinted Roses', 'Flowers & Greenery']);

    const imagePath = new URL((await http.get(`${BASE}/lines/${ids[0]}`).set(auth('admin'))).body.imageUrl).pathname;
    await http.delete(`${BASE}/lines/${ids[0]}`).set(auth('admin')).expect(204);
    await http.get(imagePath).expect(404);
    await http.delete(`${BASE}/lines/${ids[0]}`).set(auth('admin')).expect(404);
  });
});

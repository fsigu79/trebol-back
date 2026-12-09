/**
 * E2E del hero (carrusel) del home: la app real (guards, validación, subida, almacenamiento en disco,
 * servido de imágenes), con repositorios en memoria en lugar de PostgreSQL.
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { INestApplication } from '@nestjs/common';
import { TokenService } from '@nestjs/authentication';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { AuthUser } from '../src/modules/auth/domain/auth-user.js';
import { InMemoryHeroSlideRepository } from '../src/modules/site-content/testing/in-memory-hero-slide.repository.js';

const storageRoot = mkdtempSync(join(tmpdir(), 'trebol-e2e-'));
Object.assign(process.env, {
  NODE_ENV: 'test',
  DATABASE_URL: 'postgresql://e2e:e2e@127.0.0.1:1/e2e', // nunca se usa: no hay consultas reales
  JWT_SECRET: 'e2e-secret-de-al-menos-treinta-y-dos-caracteres',
  APP_URL: 'http://api.test',
  STORAGE_ROOT: storageRoot,
  CORS_ORIGINS: 'http://localhost:4200,http://localhost:4201',
  AUTH_DEV_BYPASS: 'false', // las pruebas de permisos no deben heredar el acceso directo del .env
});

// Se importan después de fijar el entorno: ConfigModule lo valida al cargar.
const { AppModule } = await import('../src/app.module.js');
const { configureApp } = await import('../src/app.setup.js');
const { AUTH_USER_REPOSITORY } = await import('../src/modules/auth/domain/auth-user.repository.js');
const { DrizzleRefreshTokenStore } = await import(
  '../src/modules/auth/infrastructure/drizzle-refresh-token.store.js'
);
const { HERO_SLIDE_REPOSITORY } = await import(
  '../src/modules/site-content/domain/hero-slide.repository.js'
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

describe('Hero del home, slides (e2e)', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  let slides: InMemoryHeroSlideRepository;
  const token: Record<string, string> = {};

  const BASE = '/api/site/home/hero';
  const body = (title: string, isActive = true) => ({
    title,
    text: `Fresh-cut roses: ${title}`,
    primaryCta: { label: 'See catalog', href: '/catalog' },
    secondaryCta: { label: 'Write us', href: 'mailto:ventas@trebolroses.com' },
    isActive,
  });

  beforeAll(async () => {
    slides = new InMemoryHeroSlideRepository();
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(HERO_SLIDE_REPOSITORY)
      .useValue(slides)
      .overrideProvider(AUTH_USER_REPOSITORY)
      .useValue({
        findActiveById: async (id: string) =>
          Object.values(USERS).find((u) => u.id === id) ?? null,
      })
      // Sin registrar un almacén propio, @nestjs/authentication usa el de memoria.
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

  const auth = (who: string) => ({ Authorization: `Bearer ${token[who]}` });

  const ids: string[] = [];

  it('GET público: sin slides devuelve una lista vacía', async () => {
    const res = await http.get(BASE).expect(200);
    expect(res.body).toEqual({ slides: [] });
  });

  it('crear, editar, borrar y ordenar exigen sesión (401) y el permiso (403)', async () => {
    const someId = '00000000-0000-4000-8000-000000000123';
    await http.get(`${BASE}/slides`).expect(401);
    await http.post(`${BASE}/slides`).send(body('X')).expect(401);
    await http.get(`${BASE}/slides`).set(auth('viewer')).expect(403);
    await http.post(`${BASE}/slides`).set(auth('viewer')).send(body('X')).expect(403);
    await http.put(`${BASE}/slides/${someId}`).set(auth('viewer')).send(body('X')).expect(403);
    await http.delete(`${BASE}/slides/${someId}`).set(auth('viewer')).expect(403);
    await http.put(`${BASE}/order`).set(auth('viewer')).send({ ids: [someId] }).expect(403);
    expect(slides.slides.size).toBe(0);
  });

  it('valida el cuerpo (400) y bloquea enlaces peligrosos (422)', async () => {
    await http.post(`${BASE}/slides`).set(auth('admin')).send({ ...body('X'), title: '' }).expect(400);
    await http.post(`${BASE}/slides`).set(auth('admin')).send({ ...body('X'), extra: 1 }).expect(400);
    const res = await http
      .post(`${BASE}/slides`)
      .set(auth('admin'))
      .send({ ...body('X'), primaryCta: { label: 'X', href: 'javascript:alert(1)' } })
      .expect(422);
    expect(res.body.message).toMatch(/Botón principal/);
    await http.get(`${BASE}/slides/no-es-uuid`).set(auth('admin')).expect(400);
  });

  it('crea varios slides en orden; el público solo ve los activos', async () => {
    for (const [title, active] of [['Uno', true], ['Dos', false], ['Tres', true]] as const) {
      const res = await http.post(`${BASE}/slides`).set(auth('admin')).send(body(title, active)).expect(201);
      expect(res.body).toMatchObject({ ...body(title, active), imageUrl: null });
      ids.push(res.body.id);
    }
    const all = await http.get(`${BASE}/slides`).set(auth('admin')).expect(200);
    expect(all.body.map((s: { title: string }) => s.title)).toEqual(['Uno', 'Dos', 'Tres']);

    const pub = await http.get(BASE).expect(200);
    expect(pub.body.slides.map((s: { title: string }) => s.title)).toEqual(['Uno', 'Tres']);
  });

  it('edita un slide (y activarlo lo publica)', async () => {
    const res = await http.put(`${BASE}/slides/${ids[1]}`).set(auth('admin')).send(body('Dos editado')).expect(200);
    expect(res.body).toMatchObject({ title: 'Dos editado', isActive: true, position: 1 });
    const pub = await http.get(BASE).expect(200);
    expect(pub.body.slides.map((s: { title: string }) => s.title)).toEqual(['Uno', 'Dos editado', 'Tres']);
  });

  it('reordena; un orden incompleto da 422', async () => {
    const res = await http.put(`${BASE}/order`).set(auth('admin')).send({ ids: [ids[2], ids[0], ids[1]] }).expect(200);
    expect(res.body.map((s: { title: string }) => s.title)).toEqual(['Tres', 'Uno', 'Dos editado']);
    await http.put(`${BASE}/order`).set(auth('admin')).send({ ids: [ids[0]] }).expect(422);
  });

  it('subir imagen: sin permiso no escribe nada', async () => {
    await http.post(`${BASE}/slides/${ids[0]}/image`).attach('image', PNG, 'hero.png').expect(401);
    await http.post(`${BASE}/slides/${ids[0]}/image`).set(auth('viewer')).attach('image', PNG, 'hero.png').expect(403);
    expect(slides.slides.get(ids[0])?.imageKey).toBeNull();
  });

  it('subir imagen: rechaza no-imágenes (415), muy grandes (413), ausentes (400) y slides inexistentes (404)', async () => {
    const url = `${BASE}/slides/${ids[0]}/image`;
    await http.post(url).set(auth('admin')).attach('image', Buffer.from('<script>alert(1)</script>'), 'fake.png').expect(415);
    await http
      .post(url)
      .set(auth('admin'))
      .attach('image', Buffer.concat([PNG, Buffer.alloc(5 * 1024 * 1024)]), 'big.png')
      .expect(413);
    await http.post(url).set(auth('admin')).expect(400);
    await http
      .post(`${BASE}/slides/00000000-0000-4000-8000-000000000999/image`)
      .set(auth('admin'))
      .attach('image', PNG, 'x.png')
      .expect(404);
  });

  const imagePath: Record<string, string> = {};

  it('cada slide tiene su propia imagen, servida en /media', async () => {
    for (const id of [ids[0], ids[2]]) {
      const res = await http.post(`${BASE}/slides/${id}/image`).set(auth('admin')).attach('image', PNG, 'foto.png').expect(200);
      expect(res.body.imageUrl).toMatch(/^http:\/\/api\.test\/media\/site\/home\/hero\/[a-f0-9-]{36}\.png$/);
      imagePath[id] = new URL(res.body.imageUrl).pathname;
    }
    expect(imagePath[ids[0]]).not.toBe(imagePath[ids[2]]);
    const img = await http.get(imagePath[ids[0]]).expect(200);
    expect(img.headers['content-type']).toBe('image/png');
    expect(img.headers['cross-origin-resource-policy']).toBe('cross-origin');
    expect(Buffer.compare(img.body as Buffer, PNG)).toBe(0);

    const pub = await http.get(BASE).expect(200);
    expect(pub.body.slides.filter((s: { imageUrl: string | null }) => s.imageUrl)).toHaveLength(2);
  });

  it('reemplazar la imagen borra la anterior; quitarla la borra', async () => {
    const res = await http.post(`${BASE}/slides/${ids[0]}/image`).set(auth('admin')).attach('image', PNG, 'otra.png').expect(200);
    await http.get(imagePath[ids[0]]).expect(404);
    const newPath = new URL(res.body.imageUrl).pathname;

    const removed = await http.delete(`${BASE}/slides/${ids[0]}/image`).set(auth('admin')).expect(200);
    expect(removed.body.imageUrl).toBeNull();
    await http.get(newPath).expect(404);
  });

  it('borrar un slide borra su imagen y lo saca del sitio', async () => {
    await http.delete(`${BASE}/slides/${ids[2]}`).set(auth('admin')).expect(204);
    await http.get(imagePath[ids[2]]).expect(404);
    await http.delete(`${BASE}/slides/${ids[2]}`).set(auth('admin')).expect(404);
    const pub = await http.get(BASE).expect(200);
    expect(pub.body.slides.map((s: { title: string }) => s.title)).toEqual(['Uno', 'Dos editado']);
  });

  it('/media no sirve rutas inventadas', async () => {
    await http.get('/media/../../.env').expect((r) => expect([400, 404]).toContain(r.status));
    await http.get('/media/site/home/hero/no-existe.png').expect(400);
  });
});

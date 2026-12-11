/**
 * E2E de productos: la app real (guards, validación, subida y servido de fotos),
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
import { InMemoryProductRepository } from '../src/modules/products/testing/in-memory-product.repository.js';

const storageRoot = mkdtempSync(join(tmpdir(), 'trebol-e2e-products-'));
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
const { PRODUCT_REPOSITORY } = await import('../src/modules/products/domain/product.repository.js');
const { CATEGORY_REPOSITORY } = await import('../src/modules/categories/domain/category.repository.js');
const { InMemoryCategoryRepository } = await import(
  '../src/modules/categories/testing/in-memory-category.repository.js'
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
  reader: user(2, ['VENTAS'], ['products.read', 'categories.read']),
};

describe('Productos (e2e)', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  const repo = new InMemoryProductRepository();
  const categoryRepo = new InMemoryCategoryRepository();
  const token: Record<string, string> = {};
  const auth = (who: string) => ({ Authorization: `Bearer ${token[who]}` });
  let id = '';
  let imageIds: string[] = [];

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PRODUCT_REPOSITORY)
      .useValue(repo)
      .overrideProvider(CATEGORY_REPOSITORY)
      .useValue(categoryRepo)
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

  it('GET público sin productos', async () => {
    expect((await http.get('/api/products/published').expect(200)).body).toEqual({ products: [] });
    expect((await http.get('/api/products/catalog').expect(200)).body).toEqual({ products: [] });
  });

  it('leer exige products.read; crear exige products.create', async () => {
    await http.get('/api/products').expect(401);
    await http.get('/api/products').set(auth('reader')).expect(200);
    await http.post('/api/products').set(auth('reader')).send({ name: 'X' }).expect(403);
    expect(repo.products.size).toBe(0);
  });

  it('crea (400 sin nombre, 422 si se pide activo sin fotos)', async () => {
    await http.post('/api/products').set(auth('admin')).send({ name: '' }).expect(400);
    await http.post('/api/products').set(auth('admin')).send({ name: 'Freedom Rose', isActive: true }).expect(422);
    const res = await http.post('/api/products').set(auth('admin')).send({ name: 'Freedom Rose' }).expect(201);
    expect(res.body).toMatchObject({ name: 'Freedom Rose', isActive: false, images: [] });
    id = res.body.id;
  });

  it('sube fotos (rechaza no-imágenes) y las sirve en /media', async () => {
    await http.post(`/api/products/${id}/images`).set(auth('admin')).attach('image', Buffer.from('hola'), 'x.png').expect(415);
    await http.post(`/api/products/${id}/images`).set(auth('admin')).attach('image', PNG, 'a.png').expect(200);
    const res = await http.post(`/api/products/${id}/images`).set(auth('admin')).attach('image', PNG, 'b.png').expect(200);
    expect(res.body.images).toHaveLength(2);
    expect(res.body.images[0].url).toMatch(/^http:\/\/api\.test\/media\/products\/[a-f0-9-]{36}\.png$/);
    await http.get(new URL(res.body.images[0].url).pathname).expect(200);
    imageIds = res.body.images.map((i: { id: string }) => i.id);
  });

  it('activo y best seller: aparece en lo público con su foto principal', async () => {
    const active = await http.put(`/api/products/${id}`).set(auth('admin')).send({ name: 'Freedom Rose', isActive: true }).expect(200);
    expect(active.body.isBestSeller).toBe(false);
    expect((await http.get('/api/products/published').expect(200)).body.products).toHaveLength(0);
    await http.put(`/api/products/${id}`).set(auth('admin')).send({ name: 'Freedom Rose', isActive: true, isBestSeller: 'si' }).expect(400);
    await http.put(`/api/products/${id}`).set(auth('admin')).send({ name: 'Freedom Rose', isActive: true, isBestSeller: true }).expect(200);
    const pub = (await http.get('/api/products/published').expect(200)).body.products;
    expect(pub).toHaveLength(1);
    expect(pub[0]).toMatchObject({ id, name: 'Freedom Rose', images: [expect.any(String), expect.any(String)] });
    expect(pub[0].imageUrl).toBe(pub[0].images[0]);
  });

  it('página pública por slug: 404 si no existe; activo con foto, 200', async () => {
    await http.get('/api/products/catalog/no-existe').expect(404);
    const res = await http.get('/api/products/catalog/freedom-rose').expect(200);
    expect(res.body).toMatchObject({ id, slug: 'freedom-rose', name: 'Freedom Rose', subtitle: null, specs: [] });
    expect(res.body.images).toHaveLength(2);
    expect((await http.get('/api/products/catalog').expect(200)).body.products[0].slug).toBe('freedom-rose');
  });

  it('slug-availability exige products.read; normaliza y excluye al propio producto', async () => {
    await http.get('/api/products/slug-availability?slug=x').expect(401);
    const taken = await http.get('/api/products/slug-availability').query({ slug: ' Freedom-Rose ' }).set(auth('reader')).expect(200);
    expect(taken.body).toEqual({ slug: 'freedom-rose', valid: true, available: false });
    const own = await http.get('/api/products/slug-availability').query({ slug: 'freedom-rose', excludeId: id }).set(auth('reader')).expect(200);
    expect(own.body.available).toBe(true);
    const bad = await http.get('/api/products/slug-availability').query({ slug: 'no vale' }).set(auth('reader')).expect(200);
    expect(bad.body).toEqual({ slug: 'no vale', valid: false, available: false });
    await http.get('/api/products/slug-availability').query({ slug: 'x', excludeId: 'no-uuid' }).set(auth('reader')).expect(400);
  });

  it('slug explícito: formato inválido 400, ocupado 409; textos y ficha en el PUT', async () => {
    await http.post('/api/products').set(auth('admin')).send({ name: 'Otra', slug: 'con espacio' }).expect(400);
    const conflict = await http.post('/api/products').set(auth('admin')).send({ name: 'Otra', slug: 'FREEDOM-ROSE' }).expect(409);
    expect(conflict.body.message ?? JSON.stringify(conflict.body)).toMatch(/Ese slug ya lo usa otro producto/);
    const res = await http
      .put(`/api/products/${id}`)
      .set(auth('admin'))
      .send({ name: 'Freedom Rose', isActive: true, subtitle: 'Sub', specs: [{ label: 'Type', value: 'Standard' }] })
      .expect(200);
    expect(res.body).toMatchObject({ slug: 'freedom-rose', subtitle: 'Sub', description: null, specs: [{ label: 'Type', value: 'Standard' }] });
    await http.put(`/api/products/${id}`).set(auth('admin')).send({ name: 'Freedom Rose', isActive: true, specs: [{ label: '', value: 'x' }] }).expect(400);
  });

  it('reordena las fotos y cambia la principal', async () => {
    const res = await http.put(`/api/products/${id}/images/order`).set(auth('admin')).send({ ids: [imageIds[1], imageIds[0]] }).expect(200);
    expect(res.body.images.map((i: { id: string }) => i.id)).toEqual([imageIds[1], imageIds[0]]);
  });

  it('quita una foto; la única de un producto activo da 422', async () => {
    const after = await http.delete(`/api/products/${id}/images/${imageIds[0]}`).set(auth('admin')).expect(200);
    expect(after.body.images).toHaveLength(1);
    await http.delete(`/api/products/${id}/images/${imageIds[1]}`).set(auth('admin')).expect(422);
  });

  it('borra el producto con sus fotos', async () => {
    const path = new URL((await http.get(`/api/products/${id}`).set(auth('admin'))).body.images[0].url).pathname;
    await http.delete(`/api/products/${id}`).set(auth('reader')).expect(403);
    await http.delete(`/api/products/${id}`).set(auth('admin')).expect(204);
    await http.get(path).expect(404);
    await http.get(`/api/products/${id}`).set(auth('admin')).expect(404);
    await http.get('/api/products/no-es-uuid').set(auth('admin')).expect(400);
  });

  describe('Categorías', () => {
    let rosas = '';

    it('listar exige categories.read; crear exige categories.create', async () => {
      await http.get('/api/categories').expect(401);
      await http.post('/api/categories').set(auth('reader')).send({ name: 'Rosas' }).expect(403);
      await http.post('/api/categories').set(auth('admin')).send({ name: '' }).expect(400);
      const res = await http.post('/api/categories').set(auth('admin')).send({ name: ' Rosas ' }).expect(201);
      expect(res.body).toMatchObject({ name: 'Rosas', productCount: 0 });
      rosas = res.body.id;
      await http.post('/api/categories').set(auth('admin')).send({ name: 'rosas' }).expect(409);
      const list = (await http.get('/api/categories').set(auth('reader')).expect(200)).body;
      expect(list.map((c: { name: string }) => c.name)).toEqual(['Rosas']);
    });

    it('renombra; un id que no existe da 404', async () => {
      await http.put(`/api/categories/${rosas}`).set(auth('reader')).send({ name: 'X' }).expect(403);
      const res = await http.put(`/api/categories/${rosas}`).set(auth('admin')).send({ name: 'Rosas premium' }).expect(200);
      expect(res.body.name).toBe('Rosas premium');
      await http.put('/api/categories/00000000-0000-4000-8000-000000000000').set(auth('admin')).send({ name: 'Y' }).expect(404);
      await http.put('/api/categories/no-es-uuid').set(auth('admin')).send({ name: 'Y' }).expect(400);
    });

    it('GET /categories/published es público y solo trae las activas', async () => {
      const before = (await http.get('/api/categories/published').expect(200)).body.categories;
      expect(before).toContainEqual({ id: rosas, name: expect.any(String) });
      await http.patch(`/api/categories/${rosas}/active`).set(auth('admin')).send({ isActive: false }).expect(200);
      const after = (await http.get('/api/categories/published').expect(200)).body.categories;
      expect(after.find((c: { id: string }) => c.id === rosas)).toBeUndefined();
      await http.patch(`/api/categories/${rosas}/active`).set(auth('admin')).send({ isActive: true }).expect(200);
    });

    it('se desactiva y se activa con PATCH (exige categories.update)', async () => {
      await http.patch(`/api/categories/${rosas}/active`).set(auth('reader')).send({ isActive: false }).expect(403);
      await http.patch(`/api/categories/${rosas}/active`).set(auth('admin')).send({ isActive: 'no' }).expect(400);
      const off = await http.patch(`/api/categories/${rosas}/active`).set(auth('admin')).send({ isActive: false }).expect(200);
      expect(off.body).toMatchObject({ id: rosas, isActive: false });
      await http.patch(`/api/categories/${rosas}/active`).set(auth('admin')).send({ isActive: true }).expect(200);
      await http.patch('/api/categories/00000000-0000-4000-8000-000000000000/active').set(auth('admin')).send({ isActive: true }).expect(404);
    });

    it('un producto recibe la categoría y la muestra; una inexistente da 422', async () => {
      repo.categoryNames.set(rosas, 'Rosas premium');
      const res = await http.post('/api/products').set(auth('admin')).send({ name: 'Con categoría', categoryId: rosas }).expect(201);
      expect(res.body).toMatchObject({ categoryId: rosas, category: { id: rosas, name: 'Rosas premium' } });
      await http.post('/api/products').set(auth('admin')).send({ name: 'Z', categoryId: 'no-es-uuid' }).expect(400);
      await http.post('/api/products').set(auth('admin')).send({ name: 'Z', categoryId: '00000000-0000-4000-8000-000000000009' }).expect(422);
      await http.delete(`/api/products/${res.body.id}`).set(auth('admin')).expect(204);
    });

    it('no se borra si un producto la usa (409); libre, se borra', async () => {
      categoryRepo.usage.set(rosas, 1);
      const res = await http.delete(`/api/categories/${rosas}`).set(auth('admin')).expect(409);
      expect(res.body.message ?? JSON.stringify(res.body)).toMatch(/Un producto usa esta categoría/);
      categoryRepo.usage.set(rosas, 0);
      await http.delete(`/api/categories/${rosas}`).set(auth('reader')).expect(403);
      await http.delete(`/api/categories/${rosas}`).set(auth('admin')).expect(204);
      await http.delete(`/api/categories/${rosas}`).set(auth('admin')).expect(404);
    });
  });
});

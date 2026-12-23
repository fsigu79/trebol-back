/**
 * Products E2E: the real app (guards, validation, photo upload and serving),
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
import { InMemoryProductRepository } from '../src/modules/products/testing/in-memory-product.repository.js';

const storageRoot = mkdtempSync(join(tmpdir(), 'trebol-e2e-products-'));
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
const { PRODUCT_REPOSITORY } = await import('../src/modules/products/domain/product.repository.js');
const { CATEGORY_REPOSITORY } = await import('../src/modules/categories/domain/category.repository.js');
const { InMemoryCategoryRepository } = await import(
  '../src/modules/categories/testing/in-memory-category.repository.js'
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
  reader: user(2, ['VENTAS'], ['products.read', 'categories.read']),
};

describe('Products (e2e)', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  const repo = new InMemoryProductRepository();
  const categoryRepo = new InMemoryCategoryRepository();
  const token: Record<string, string> = {};
  const auth = (who: string) => ({ Cookie: token[who] });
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

  it('public GET with no products', async () => {
    expect((await http.get('/api/products/published').expect(200)).body).toEqual({ products: [] });
    expect((await http.get('/api/products/catalog').expect(200)).body).toEqual({ products: [] });
  });

  it('reading requires products.read; creating requires products.create', async () => {
    await http.get('/api/products').expect(401);
    await http.get('/api/products').set(auth('reader')).expect(200);
    await http.post('/api/products').set(auth('reader')).send({ name: 'X' }).expect(403);
    expect(repo.products.size).toBe(0);
  });

  it('creates (400 without a name, 422 if active is requested without photos)', async () => {
    await http.post('/api/products').set(auth('admin')).send({ name: '' }).expect(400);
    await http.post('/api/products').set(auth('admin')).send({ name: 'Freedom Rose', isActive: true }).expect(422);
    const res = await http.post('/api/products').set(auth('admin')).send({ name: 'Freedom Rose' }).expect(201);
    expect(res.body).toMatchObject({ name: 'Freedom Rose', isActive: false, images: [] });
    id = res.body.id;
  });

  it('uploads photos (rejects non-images) and serves them at /media', async () => {
    await http.post(`/api/products/${id}/images`).set(auth('admin')).attach('image', Buffer.from('hello'), 'x.png').expect(415);
    await http.post(`/api/products/${id}/images`).set(auth('admin')).attach('image', PNG, 'a.png').expect(200);
    const res = await http.post(`/api/products/${id}/images`).set(auth('admin')).attach('image', PNG, 'b.png').expect(200);
    expect(res.body.images).toHaveLength(2);
    expect(res.body.images[0].url).toMatch(/^http:\/\/api\.test\/media\/products\/[a-f0-9-]{36}\.png$/);
    await http.get(new URL(res.body.images[0].url).pathname).expect(200);
    imageIds = res.body.images.map((i: { id: string }) => i.id);
  });

  it('active and best seller: shows up publicly with its main photo', async () => {
    const active = await http.put(`/api/products/${id}`).set(auth('admin')).send({ name: 'Freedom Rose', isActive: true }).expect(200);
    expect(active.body.isBestSeller).toBe(false);
    expect((await http.get('/api/products/published').expect(200)).body.products).toHaveLength(0);
    await http.put(`/api/products/${id}`).set(auth('admin')).send({ name: 'Freedom Rose', isActive: true, isBestSeller: 'yes' }).expect(400);
    await http.put(`/api/products/${id}`).set(auth('admin')).send({ name: 'Freedom Rose', isActive: true, isBestSeller: true }).expect(200);
    const pub = (await http.get('/api/products/published').expect(200)).body.products;
    expect(pub).toHaveLength(1);
    expect(pub[0]).toMatchObject({ id, name: 'Freedom Rose', images: [expect.any(String), expect.any(String)] });
    expect(pub[0].imageUrl).toBe(pub[0].images[0]);
  });

  it('public page by slug: 404 if missing; active with a photo, 200', async () => {
    await http.get('/api/products/catalog/missing').expect(404);
    const res = await http.get('/api/products/catalog/freedom-rose').expect(200);
    expect(res.body).toMatchObject({ id, slug: 'freedom-rose', name: 'Freedom Rose', subtitle: null, specs: [] });
    expect(res.body.images).toHaveLength(2);
    expect((await http.get('/api/products/catalog').expect(200)).body.products[0].slug).toBe('freedom-rose');
  });

  it('slug-availability requires products.read; normalizes and excludes the product itself', async () => {
    await http.get('/api/products/slug-availability?slug=x').expect(401);
    const taken = await http.get('/api/products/slug-availability').query({ slug: ' Freedom-Rose ' }).set(auth('reader')).expect(200);
    expect(taken.body).toEqual({ slug: 'freedom-rose', valid: true, available: false });
    const own = await http.get('/api/products/slug-availability').query({ slug: 'freedom-rose', excludeId: id }).set(auth('reader')).expect(200);
    expect(own.body.available).toBe(true);
    const bad = await http.get('/api/products/slug-availability').query({ slug: 'not valid' }).set(auth('reader')).expect(200);
    expect(bad.body).toEqual({ slug: 'not valid', valid: false, available: false });
    await http.get('/api/products/slug-availability').query({ slug: 'x', excludeId: 'no-uuid' }).set(auth('reader')).expect(400);
  });

  it('explicit slug: invalid format 400, taken 409; texts and specifications in the PUT', async () => {
    await http.post('/api/products').set(auth('admin')).send({ name: 'Another', slug: 'with space' }).expect(400);
    const conflict = await http.post('/api/products').set(auth('admin')).send({ name: 'Another', slug: 'FREEDOM-ROSE' }).expect(409);
    expect(conflict.body.message ?? JSON.stringify(conflict.body)).toMatch(/That slug is already used by another product/);
    const res = await http
      .put(`/api/products/${id}`)
      .set(auth('admin'))
      .send({ name: 'Freedom Rose', isActive: true, subtitle: 'Sub', specs: [{ label: 'Type', value: 'Standard' }] })
      .expect(200);
    expect(res.body).toMatchObject({ slug: 'freedom-rose', subtitle: 'Sub', description: null, specs: [{ label: 'Type', value: 'Standard' }] });
    await http.put(`/api/products/${id}`).set(auth('admin')).send({ name: 'Freedom Rose', isActive: true, specs: [{ label: '', value: 'x' }] }).expect(400);
  });

  it('reorders the photos and changes the main one', async () => {
    const res = await http.put(`/api/products/${id}/images/order`).set(auth('admin')).send({ ids: [imageIds[1], imageIds[0]] }).expect(200);
    expect(res.body.images.map((i: { id: string }) => i.id)).toEqual([imageIds[1], imageIds[0]]);
  });

  it('removes a photo; the only one of an active product gives 422', async () => {
    const after = await http.delete(`/api/products/${id}/images/${imageIds[0]}`).set(auth('admin')).expect(200);
    expect(after.body.images).toHaveLength(1);
    await http.delete(`/api/products/${id}/images/${imageIds[1]}`).set(auth('admin')).expect(422);
  });

  it('deletes the product with its photos', async () => {
    const path = new URL((await http.get(`/api/products/${id}`).set(auth('admin'))).body.images[0].url).pathname;
    await http.delete(`/api/products/${id}`).set(auth('reader')).expect(403);
    await http.delete(`/api/products/${id}`).set(auth('admin')).expect(204);
    await http.get(path).expect(404);
    await http.get(`/api/products/${id}`).set(auth('admin')).expect(404);
    await http.get('/api/products/not-a-uuid').set(auth('admin')).expect(400);
  });

  describe('Categories', () => {
    let roses = '';

    it('listing requires categories.read; creating requires categories.create', async () => {
      await http.get('/api/categories').expect(401);
      await http.post('/api/categories').set(auth('reader')).send({ name: 'Roses' }).expect(403);
      await http.post('/api/categories').set(auth('admin')).send({ name: '' }).expect(400);
      const res = await http.post('/api/categories').set(auth('admin')).send({ name: ' Roses ' }).expect(201);
      expect(res.body).toMatchObject({ name: 'Roses', productCount: 0 });
      roses = res.body.id;
      await http.post('/api/categories').set(auth('admin')).send({ name: 'roses' }).expect(409);
      const list = (await http.get('/api/categories').set(auth('reader')).expect(200)).body;
      expect(list.map((c: { name: string }) => c.name)).toEqual(['Roses']);
    });

    it('renames; a missing id gives 404', async () => {
      await http.put(`/api/categories/${roses}`).set(auth('reader')).send({ name: 'X' }).expect(403);
      const res = await http.put(`/api/categories/${roses}`).set(auth('admin')).send({ name: 'Premium roses' }).expect(200);
      expect(res.body.name).toBe('Premium roses');
      await http.put('/api/categories/00000000-0000-4000-8000-000000000000').set(auth('admin')).send({ name: 'Y' }).expect(404);
      await http.put('/api/categories/not-a-uuid').set(auth('admin')).send({ name: 'Y' }).expect(400);
    });

    it('GET /categories/published is public and only returns active ones', async () => {
      const before = (await http.get('/api/categories/published').expect(200)).body.categories;
      expect(before).toContainEqual({ id: roses, name: expect.any(String), sectionId: null });
      await http.patch(`/api/categories/${roses}/active`).set(auth('admin')).send({ isActive: false }).expect(200);
      const after = (await http.get('/api/categories/published').expect(200)).body.categories;
      expect(after.find((c: { id: string }) => c.id === roses)).toBeUndefined();
      await http.patch(`/api/categories/${roses}/active`).set(auth('admin')).send({ isActive: true }).expect(200);
    });

    it('menu sections: create, assign, reorder and publish (categories permissions)', async () => {
      await http.get('/api/category-sections').expect(401);
      await http.post('/api/category-sections').set(auth('reader')).send({ name: 'Roses' }).expect(403);
      const sectionA = (await http.post('/api/category-sections').set(auth('admin')).send({ name: 'Roses' }).expect(201)).body;
      const sectionB = (await http.post('/api/category-sections').set(auth('admin')).send({ name: 'Fillers' }).expect(201)).body;
      await http.post('/api/category-sections').set(auth('admin')).send({ name: 'roses' }).expect(409);
      await http.put('/api/categories/' + roses).set(auth('admin')).send({ name: 'Roses', sectionId: '00000000-0000-4000-8000-000000000000' }).expect(404);
      const moved = (await http.put('/api/categories/' + roses).set(auth('admin')).send({ name: 'Roses', sectionId: sectionA.id }).expect(200)).body;
      expect(moved).toMatchObject({ sectionId: sectionA.id, position: 0 });
      const order = (await http.put('/api/category-sections/order').set(auth('admin')).send({ ids: [sectionB.id, sectionA.id] }).expect(200)).body;
      expect(order.map((s: { name: string }) => s.name)).toEqual(['Fillers', 'Roses']);
      await http.put('/api/categories/order').set(auth('admin')).send({ sectionId: sectionA.id, ids: [] }).expect(422);
      await http.put('/api/categories/order').set(auth('admin')).send({ sectionId: sectionA.id, ids: [roses] }).expect(200);
      const menu = (await http.get('/api/categories/published').expect(200)).body;
      // Fillers has no category yet: only Roses is in the menu.
      expect(menu.sections).toEqual([{ id: sectionA.id, name: 'Roses', categories: [{ id: roses, name: 'Roses' }] }]);
      await http.delete('/api/category-sections/' + sectionA.id).set(auth('admin')).expect(204);
      await http.delete('/api/category-sections/' + sectionB.id).set(auth('admin')).expect(204);
      const after = (await http.get('/api/categories').set(auth('reader')).expect(200)).body;
      expect(after.find((c: { id: string }) => c.id === roses).sectionId).toBeNull();
    });

    it('is deactivated and activated with PATCH (requires categories.update)', async () => {
      await http.patch(`/api/categories/${roses}/active`).set(auth('reader')).send({ isActive: false }).expect(403);
      await http.patch(`/api/categories/${roses}/active`).set(auth('admin')).send({ isActive: 'no' }).expect(400);
      const off = await http.patch(`/api/categories/${roses}/active`).set(auth('admin')).send({ isActive: false }).expect(200);
      expect(off.body).toMatchObject({ id: roses, isActive: false });
      await http.patch(`/api/categories/${roses}/active`).set(auth('admin')).send({ isActive: true }).expect(200);
      await http.patch('/api/categories/00000000-0000-4000-8000-000000000000/active').set(auth('admin')).send({ isActive: true }).expect(404);
    });

    it('a product gets the category and shows it; a nonexistent one gives 422', async () => {
      repo.categoryNames.set(roses, 'Premium roses');
      const res = await http.post('/api/products').set(auth('admin')).send({ name: 'With category', categoryId: roses }).expect(201);
      expect(res.body).toMatchObject({ categoryId: roses, category: { id: roses, name: 'Premium roses' } });
      await http.post('/api/products').set(auth('admin')).send({ name: 'Z', categoryId: 'not-a-uuid' }).expect(400);
      await http.post('/api/products').set(auth('admin')).send({ name: 'Z', categoryId: '00000000-0000-4000-8000-000000000009' }).expect(422);
      await http.delete(`/api/products/${res.body.id}`).set(auth('admin')).expect(204);
    });

    it('is not deleted while a product uses it (409); once free, it is deleted', async () => {
      categoryRepo.usage.set(roses, 1);
      const res = await http.delete(`/api/categories/${roses}`).set(auth('admin')).expect(409);
      expect(res.body.message ?? JSON.stringify(res.body)).toMatch(/One product uses this category/);
      categoryRepo.usage.set(roses, 0);
      await http.delete(`/api/categories/${roses}`).set(auth('reader')).expect(403);
      await http.delete(`/api/categories/${roses}`).set(auth('admin')).expect(204);
      await http.delete(`/api/categories/${roses}`).set(auth('admin')).expect(404);
    });
  });
});

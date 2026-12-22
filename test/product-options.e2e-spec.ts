/**
 * Product options E2E (colors, stem lengths and box types) and product
 * configuration: the real app with in-memory repositories wired to each other.
 */
import type { INestApplication } from '@nestjs/common';
import { SessionService } from '@nestjs/authentication';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { AuthUser } from '../src/modules/auth/domain/auth-user.js';
import { InMemoryProductRepository } from '../src/modules/products/testing/in-memory-product.repository.js';
import {
  inMemoryBoxTypeRepository,
  inMemoryColorRepository,
  inMemoryStemLengthRepository,
} from '../src/modules/product-options/testing/in-memory-product-option.repository.js';

Object.assign(process.env, {
  NODE_ENV: 'test',
  DATABASE_URL: 'postgresql://e2e:e2e@127.0.0.1:1/e2e', // never used: there are no real queries
  APP_URL: 'http://api.test',
});

const { AppModule } = await import('../src/app.module.js');
const { configureApp } = await import('../src/app.setup.js');
const { AUTH_USER_REPOSITORY } = await import('../src/modules/auth/domain/auth-user.repository.js');
const { DrizzleSessionStore } = await import(
  '../src/modules/auth/infrastructure/drizzle-session.store.js'
);
const { PRODUCT_REPOSITORY } = await import('../src/modules/products/domain/product.repository.js');
const { BOX_TYPE_REPOSITORY, COLOR_REPOSITORY, STEM_LENGTH_REPOSITORY } = await import(
  '../src/modules/product-options/domain/product-option.repository.js'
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
  // products.read alone lists the options: the product editor needs them.
  reader: user(2, ['VENTAS'], ['products.read']),
  editor: user(3, ['CATALOGO'], ['colors.read', 'colors.update', 'stem-lengths.update', 'box-types.update']),
  // Box types only: the other kinds are out of reach.
  boxes: user(4, ['BODEGA'], ['box-types.read']),
};
const MISSING = '00000000-0000-4000-8000-000000000999';

describe('Product options (e2e)', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  // Wired: the product knows the options, and each option knows how many products use it.
  const colorRepo = inMemoryColorRepository((id) => productRepo.usageOf('color', id));
  const lengthRepo = inMemoryStemLengthRepository((id) => productRepo.usageOf('stemLength', id));
  const boxRepo = inMemoryBoxTypeRepository((id) => productRepo.usageOf('boxType', id));
  const productRepo = new InMemoryProductRepository({
    colors: colorRepo.records,
    stemLengths: lengthRepo.records,
    boxTypes: boxRepo.records,
  });
  const token: Record<string, string> = {};
  const auth = (who: string) => ({ Cookie: token[who] });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PRODUCT_REPOSITORY)
      .useValue(productRepo)
      .overrideProvider(COLOR_REPOSITORY)
      .useValue(colorRepo)
      .overrideProvider(STEM_LENGTH_REPOSITORY)
      .useValue(lengthRepo)
      .overrideProvider(BOX_TYPE_REPOSITORY)
      .useValue(boxRepo)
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
  });

  describe('permissions', () => {
    for (const path of ['/api/colors', '/api/stem-lengths', '/api/box-types']) {
      it(`${path}: 401 without a session, 403 without the permission`, async () => {
        await http.get(path).expect(401);
        await http.get(path).set(auth('reader')).expect(200);
        await http.post(path).set(auth('reader')).send({}).expect(403);
        await http.post(path).set(auth('editor')).send({}).expect(403);
        await http.put(`${path}/${MISSING}`).set(auth('reader')).send({}).expect(403);
        await http.patch(`${path}/${MISSING}/active`).set(auth('reader')).send({ isActive: true }).expect(403);
        await http.delete(`${path}/${MISSING}`).set(auth('editor')).expect(403);
        await http.get(path).set(auth('boxes')).expect(path === '/api/box-types' ? 200 : 403);
      });
    }

    it('each kind has its own permissions: editing colors does not edit box types', async () => {
      await http.put(`/api/colors/${MISSING}`).set(auth('editor')).send({ name: 'X', hex: '#000000' }).expect(404);
      await http.post('/api/box-types').set(auth('editor')).send({}).expect(403);
    });
  });

  let red = '';
  let white = '';
  let l40 = '';
  let l100 = '';
  let eb = '';

  it('colors: full CRUD', async () => {
    await http.post('/api/colors').set(auth('admin')).send({ name: '', hex: '#FFFFFF' }).expect(400);
    await http.post('/api/colors').set(auth('admin')).send({ name: 'Red', hex: 'FF0000' }).expect(400);
    await http.post('/api/colors').set(auth('admin')).send({ name: 'Red', hex: '#FF0000', extra: 1 }).expect(400);
    const res = await http.post('/api/colors').set(auth('admin')).send({ name: '  Bright   red ', hex: '#c8102e' }).expect(201);
    expect(res.body).toEqual({
      id: expect.any(String),
      name: 'Bright red',
      hex: '#C8102E',
      isActive: true,
      productCount: 0,
      updatedAt: expect.any(String),
    });
    red = res.body.id;
    white = (await http.post('/api/colors').set(auth('admin')).send({ name: 'White', hex: '#FFFFFF' }).expect(201)).body.id;
    await http.post('/api/colors').set(auth('admin')).send({ name: 'BRIGHT RED', hex: '#000000' }).expect(409);

    const renamed = await http.put(`/api/colors/${red}`).set(auth('editor')).send({ name: 'Red', hex: '#ff0000' }).expect(200);
    expect(renamed.body).toMatchObject({ id: red, name: 'Red', hex: '#FF0000' });
    await http.put(`/api/colors/${white}`).set(auth('admin')).send({ name: 'red', hex: '#FFFFFF' }).expect(409);
    await http.put(`/api/colors/${MISSING}`).set(auth('admin')).send({ name: 'X', hex: '#FFFFFF' }).expect(404);
    await http.put('/api/colors/not-a-uuid').set(auth('admin')).send({ name: 'X', hex: '#FFFFFF' }).expect(400);

    const off = await http.patch(`/api/colors/${white}/active`).set(auth('editor')).send({ isActive: false }).expect(200);
    expect(off.body).toMatchObject({ id: white, isActive: false });
    await http.patch(`/api/colors/${white}/active`).set(auth('admin')).send({ isActive: 'no' }).expect(400);
    await http.patch(`/api/colors/${MISSING}/active`).set(auth('admin')).send({ isActive: true }).expect(404);

    const list = (await http.get('/api/colors').set(auth('reader')).expect(200)).body;
    expect(list.map((c: { name: string }) => c.name)).toEqual(['Red', 'White']);

    const temp = (await http.post('/api/colors').set(auth('admin')).send({ name: 'Temporary', hex: '#123456' }).expect(201)).body.id;
    await http.delete(`/api/colors/${temp}`).set(auth('admin')).expect(204);
    await http.delete(`/api/colors/${temp}`).set(auth('admin')).expect(404);
  });

  it('stem lengths: natural order, optional detail', async () => {
    for (const label of ['100 CM', '50-60 CM', '40 CM']) {
      await http.post('/api/stem-lengths').set(auth('admin')).send({ label }).expect(201);
    }
    const list = (await http.get('/api/stem-lengths').set(auth('reader')).expect(200)).body;
    expect(list.map((l: { label: string }) => l.label)).toEqual(['40 CM', '50-60 CM', '100 CM']);
    expect(list[0]).toEqual({
      id: expect.any(String),
      label: '40 CM',
      detail: null,
      isActive: true,
      productCount: 0,
      updatedAt: expect.any(String),
    });
    l40 = list[0].id;
    l100 = list[2].id;
    const edited = await http.put(`/api/stem-lengths/${l40}`).set(auth('admin')).send({ label: '40 CM', detail: ' 16  inches ' }).expect(200);
    expect(edited.body.detail).toBe('16 inches');
    const cleared = await http.put(`/api/stem-lengths/${l40}`).set(auth('admin')).send({ label: '40 CM', detail: '' }).expect(200);
    expect(cleared.body.detail).toBeNull();
    await http.post('/api/stem-lengths').set(auth('admin')).send({ label: '40 cm' }).expect(409);
  });

  it('box types: creates and lists', async () => {
    const res = await http.post('/api/box-types').set(auth('admin')).send({ name: 'EB 90CM', detail: 'Eight box' }).expect(201);
    expect(res.body).toMatchObject({ name: 'EB 90CM', detail: 'Eight box', isActive: true, productCount: 0 });
    eb = res.body.id;
    await http.post('/api/box-types').set(auth('admin')).send({ name: 'hb', detail: null }).expect(201);
    const list = (await http.get('/api/box-types').set(auth('reader')).expect(200)).body;
    expect(list.map((b: { name: string }) => b.name)).toEqual(['EB 90CM', 'hb']);
    await http.post('/api/box-types').set(auth('admin')).send({ name: 'eb 90cm' }).expect(409);
  });

  describe('product configuration', () => {
    let productId = '';

    it('creates with options (inactive ones too) and returns them in order', async () => {
      await http
        .post('/api/products')
        .set(auth('admin'))
        .send({ name: 'X', colorIds: [red, red] })
        .expect(400);
      await http
        .post('/api/products')
        .set(auth('admin'))
        .send({ name: 'X', boxes: [{ boxTypeId: eb, stemsPerBox: 0 }] })
        .expect(400);
      await http
        .post('/api/products')
        .set(auth('admin'))
        .send({ name: 'X', boxes: [{ boxTypeId: eb, stemsPerBox: 50 }, { boxTypeId: eb, stemsPerBox: 50 }] })
        .expect(400);
      const unknown = await http.post('/api/products').set(auth('admin')).send({ name: 'X', colorIds: [MISSING] }).expect(422);
      expect(unknown.body.message).toMatch(/A selected color no longer exists/);

      const res = await http
        .post('/api/products')
        .set(auth('admin'))
        .send({
          name: 'Freedom',
          colorIds: [white, red],
          stemLengthIds: [l100, l40],
          boxes: [
            { boxTypeId: eb, stemsPerBox: 100 },
            { boxTypeId: eb, stemsPerBox: 50 },
          ],
        })
        .expect(201);
      productId = res.body.id;
      expect(res.body.colors).toEqual([
        { id: white, name: 'White', hex: '#FFFFFF', isActive: false },
        { id: red, name: 'Red', hex: '#FF0000', isActive: true },
      ]);
      expect(res.body.stemLengths.map((l: { label: string }) => l.label)).toEqual(['100 CM', '40 CM']);
      expect(res.body.boxes).toEqual([
        { boxTypeId: eb, name: 'EB 90CM', detail: 'Eight box', isActive: true, stemsPerBox: 100, stemsPerBunch: null },
        { boxTypeId: eb, name: 'EB 90CM', detail: 'Eight box', isActive: true, stemsPerBox: 50, stemsPerBunch: null },
      ]);
      const bare = (await http.post('/api/products').set(auth('admin')).send({ name: 'Nothing' }).expect(201)).body;
      expect(bare).toMatchObject({ colors: [], stemLengths: [], boxes: [] });

      // productCount counts distinct products (the EB box appears twice in the same product).
      const boxes = (await http.get('/api/box-types').set(auth('reader'))).body;
      expect(boxes.find((b: { id: string }) => b.id === eb).productCount).toBe(1);
    });

    it('PUT without the lists keeps them; with lists, replaces them in order', async () => {
      const kept = await http
        .put(`/api/products/${productId}`)
        .set(auth('admin'))
        .send({ name: 'Freedom', isActive: false, isBestSeller: true, categoryId: null })
        .expect(200);
      expect(kept.body.colors.map((c: { id: string }) => c.id)).toEqual([white, red]);
      expect(kept.body.stemLengths.map((l: { id: string }) => l.id)).toEqual([l100, l40]);
      expect(kept.body.boxes).toHaveLength(2);

      const replaced = await http
        .put(`/api/products/${productId}`)
        .set(auth('admin'))
        .send({ name: 'Freedom', colorIds: [red], stemLengthIds: [], boxes: [{ boxTypeId: eb, stemsPerBox: 25 }] })
        .expect(200);
      expect(replaced.body.colors.map((c: { id: string }) => c.id)).toEqual([red]);
      expect(replaced.body.stemLengths).toEqual([]);
      expect(replaced.body.boxes).toMatchObject([{ boxTypeId: eb, stemsPerBox: 25 }]);

      const one = (await http.get(`/api/products/${productId}`).set(auth('reader')).expect(200)).body;
      expect(one.colors.map((c: { id: string }) => c.id)).toEqual([red]);
      const all = (await http.get('/api/products').set(auth('reader')).expect(200)).body;
      expect(all.find((p: { id: string }) => p.id === productId).boxes).toHaveLength(1);
    });

    it('an option in use is not deleted (409); once free, it is', async () => {
      const res = await http.delete(`/api/colors/${red}`).set(auth('admin')).expect(409);
      expect(res.body.message).toBe('One product uses this color. Unassign it before deleting it.');
      await http.delete(`/api/box-types/${eb}`).set(auth('admin')).expect(409);
      // Nobody uses white anymore; nor the 40 length.
      await http.delete(`/api/colors/${white}`).set(auth('admin')).expect(204);
      await http.delete(`/api/stem-lengths/${l40}`).set(auth('admin')).expect(204);
      // Deleting the product frees the option.
      await http.delete(`/api/products/${productId}`).set(auth('admin')).expect(204);
      await http.delete(`/api/colors/${red}`).set(auth('admin')).expect(204);
    });

    it('GET /products/published keeps its shape', async () => {
      const res = await http.get('/api/products/published').expect(200);
      expect(res.body).toEqual({ products: [] });
    });
  });
});

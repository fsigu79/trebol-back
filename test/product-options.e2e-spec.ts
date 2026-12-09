/**
 * E2E de opciones de producto (colores, largos de tallo y tipos de caja) y de la
 * configuración de productos: la app real con repositorios en memoria conectados entre sí.
 */
import type { INestApplication } from '@nestjs/common';
import { TokenService } from '@nestjs/authentication';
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
  DATABASE_URL: 'postgresql://e2e:e2e@127.0.0.1:1/e2e', // nunca se usa: no hay consultas reales
  JWT_SECRET: 'e2e-secret-de-al-menos-treinta-y-dos-caracteres',
  APP_URL: 'http://api.test',
  AUTH_DEV_BYPASS: 'false', // las pruebas de permisos no deben heredar el acceso directo del .env
});

const { AppModule } = await import('../src/app.module.js');
const { configureApp } = await import('../src/app.setup.js');
const { AUTH_USER_REPOSITORY } = await import('../src/modules/auth/domain/auth-user.repository.js');
const { DrizzleRefreshTokenStore } = await import(
  '../src/modules/auth/infrastructure/drizzle-refresh-token.store.js'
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
  reader: user(2, ['VENTAS'], ['product-options.read', 'products.read']),
  editor: user(3, ['CATALOGO'], ['product-options.read', 'product-options.update']),
};
const MISSING = '00000000-0000-4000-8000-000000000999';

describe('Opciones de producto (e2e)', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  // Conectados: el producto conoce las opciones, y cada opción sabe cuántos productos la usan.
  const colorRepo = inMemoryColorRepository((id) => productRepo.usageOf('color', id));
  const lengthRepo = inMemoryStemLengthRepository((id) => productRepo.usageOf('stemLength', id));
  const boxRepo = inMemoryBoxTypeRepository((id) => productRepo.usageOf('boxType', id));
  const productRepo = new InMemoryProductRepository({
    colors: colorRepo.records,
    stemLengths: lengthRepo.records,
    boxTypes: boxRepo.records,
  });
  const token: Record<string, string> = {};
  const auth = (who: string) => ({ Authorization: `Bearer ${token[who]}` });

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
  });

  describe('permisos', () => {
    for (const path of ['/api/colors', '/api/stem-lengths', '/api/box-types']) {
      it(`${path}: 401 sin sesión, 403 sin el permiso`, async () => {
        await http.get(path).expect(401);
        await http.get(path).set(auth('reader')).expect(200);
        await http.post(path).set(auth('reader')).send({}).expect(403);
        await http.post(path).set(auth('editor')).send({}).expect(403);
        await http.put(`${path}/${MISSING}`).set(auth('reader')).send({}).expect(403);
        await http.patch(`${path}/${MISSING}/active`).set(auth('reader')).send({ isActive: true }).expect(403);
        await http.delete(`${path}/${MISSING}`).set(auth('editor')).expect(403);
      });
    }
  });

  let rojo = '';
  let blanco = '';
  let l40 = '';
  let l100 = '';
  let eb = '';

  it('colores: CRUD completo', async () => {
    await http.post('/api/colors').set(auth('admin')).send({ name: '', hex: '#FFFFFF' }).expect(400);
    await http.post('/api/colors').set(auth('admin')).send({ name: 'Rojo', hex: 'FF0000' }).expect(400);
    await http.post('/api/colors').set(auth('admin')).send({ name: 'Rojo', hex: '#FF0000', extra: 1 }).expect(400);
    const res = await http.post('/api/colors').set(auth('admin')).send({ name: '  Rojo   vivo ', hex: '#c8102e' }).expect(201);
    expect(res.body).toEqual({
      id: expect.any(String),
      name: 'Rojo vivo',
      hex: '#C8102E',
      isActive: true,
      productCount: 0,
      updatedAt: expect.any(String),
    });
    rojo = res.body.id;
    blanco = (await http.post('/api/colors').set(auth('admin')).send({ name: 'Blanco', hex: '#FFFFFF' }).expect(201)).body.id;
    await http.post('/api/colors').set(auth('admin')).send({ name: 'ROJO VIVO', hex: '#000000' }).expect(409);

    const renamed = await http.put(`/api/colors/${rojo}`).set(auth('editor')).send({ name: 'Rojo', hex: '#ff0000' }).expect(200);
    expect(renamed.body).toMatchObject({ id: rojo, name: 'Rojo', hex: '#FF0000' });
    await http.put(`/api/colors/${blanco}`).set(auth('admin')).send({ name: 'rojo', hex: '#FFFFFF' }).expect(409);
    await http.put(`/api/colors/${MISSING}`).set(auth('admin')).send({ name: 'X', hex: '#FFFFFF' }).expect(404);
    await http.put('/api/colors/no-es-uuid').set(auth('admin')).send({ name: 'X', hex: '#FFFFFF' }).expect(400);

    const off = await http.patch(`/api/colors/${blanco}/active`).set(auth('editor')).send({ isActive: false }).expect(200);
    expect(off.body).toMatchObject({ id: blanco, isActive: false });
    await http.patch(`/api/colors/${blanco}/active`).set(auth('admin')).send({ isActive: 'no' }).expect(400);
    await http.patch(`/api/colors/${MISSING}/active`).set(auth('admin')).send({ isActive: true }).expect(404);

    const list = (await http.get('/api/colors').set(auth('reader')).expect(200)).body;
    expect(list.map((c: { name: string }) => c.name)).toEqual(['Blanco', 'Rojo']);

    const temp = (await http.post('/api/colors').set(auth('admin')).send({ name: 'Temporal', hex: '#123456' }).expect(201)).body.id;
    await http.delete(`/api/colors/${temp}`).set(auth('admin')).expect(204);
    await http.delete(`/api/colors/${temp}`).set(auth('admin')).expect(404);
  });

  it('largos de tallo: orden natural, detalle opcional', async () => {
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

  it('tipos de caja: crea y lista', async () => {
    const res = await http.post('/api/box-types').set(auth('admin')).send({ name: 'EB 90CM', detail: 'Eight box' }).expect(201);
    expect(res.body).toMatchObject({ name: 'EB 90CM', detail: 'Eight box', isActive: true, productCount: 0 });
    eb = res.body.id;
    await http.post('/api/box-types').set(auth('admin')).send({ name: 'hb', detail: null }).expect(201);
    const list = (await http.get('/api/box-types').set(auth('reader')).expect(200)).body;
    expect(list.map((b: { name: string }) => b.name)).toEqual(['EB 90CM', 'hb']);
    await http.post('/api/box-types').set(auth('admin')).send({ name: 'eb 90cm' }).expect(409);
  });

  describe('configuración de productos', () => {
    let productId = '';

    it('crea con opciones (inactivas también) y las devuelve en orden', async () => {
      await http
        .post('/api/products')
        .set(auth('admin'))
        .send({ name: 'X', colorIds: [rojo, rojo] })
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
      expect(unknown.body.message).toMatch(/Algún color elegido ya no existe/);

      const res = await http
        .post('/api/products')
        .set(auth('admin'))
        .send({
          name: 'Freedom',
          colorIds: [blanco, rojo],
          stemLengthIds: [l100, l40],
          boxes: [
            { boxTypeId: eb, stemsPerBox: 100 },
            { boxTypeId: eb, stemsPerBox: 50 },
          ],
        })
        .expect(201);
      productId = res.body.id;
      expect(res.body.colors).toEqual([
        { id: blanco, name: 'Blanco', hex: '#FFFFFF', isActive: false },
        { id: rojo, name: 'Rojo', hex: '#FF0000', isActive: true },
      ]);
      expect(res.body.stemLengths.map((l: { label: string }) => l.label)).toEqual(['100 CM', '40 CM']);
      expect(res.body.boxes).toEqual([
        { boxTypeId: eb, name: 'EB 90CM', detail: 'Eight box', isActive: true, stemsPerBox: 100 },
        { boxTypeId: eb, name: 'EB 90CM', detail: 'Eight box', isActive: true, stemsPerBox: 50 },
      ]);
      const sinNada = (await http.post('/api/products').set(auth('admin')).send({ name: 'Sin nada' }).expect(201)).body;
      expect(sinNada).toMatchObject({ colors: [], stemLengths: [], boxes: [] });

      // productCount cuenta productos distintos (la caja EB está dos veces en el mismo producto).
      const boxes = (await http.get('/api/box-types').set(auth('reader'))).body;
      expect(boxes.find((b: { id: string }) => b.id === eb).productCount).toBe(1);
    });

    it('PUT sin las listas las conserva; con listas, las reemplaza en orden', async () => {
      const kept = await http
        .put(`/api/products/${productId}`)
        .set(auth('admin'))
        .send({ name: 'Freedom', isActive: false, isBestSeller: true, categoryId: null })
        .expect(200);
      expect(kept.body.colors.map((c: { id: string }) => c.id)).toEqual([blanco, rojo]);
      expect(kept.body.stemLengths.map((l: { id: string }) => l.id)).toEqual([l100, l40]);
      expect(kept.body.boxes).toHaveLength(2);

      const replaced = await http
        .put(`/api/products/${productId}`)
        .set(auth('admin'))
        .send({ name: 'Freedom', colorIds: [rojo], stemLengthIds: [], boxes: [{ boxTypeId: eb, stemsPerBox: 25 }] })
        .expect(200);
      expect(replaced.body.colors.map((c: { id: string }) => c.id)).toEqual([rojo]);
      expect(replaced.body.stemLengths).toEqual([]);
      expect(replaced.body.boxes).toMatchObject([{ boxTypeId: eb, stemsPerBox: 25 }]);

      const one = (await http.get(`/api/products/${productId}`).set(auth('reader')).expect(200)).body;
      expect(one.colors.map((c: { id: string }) => c.id)).toEqual([rojo]);
      const all = (await http.get('/api/products').set(auth('reader')).expect(200)).body;
      expect(all.find((p: { id: string }) => p.id === productId).boxes).toHaveLength(1);
    });

    it('no se borra una opción en uso (409); libre, sí', async () => {
      const res = await http.delete(`/api/colors/${rojo}`).set(auth('admin')).expect(409);
      expect(res.body.message).toBe('Un producto usa este color. Quítaselo antes de borrarlo.');
      await http.delete(`/api/box-types/${eb}`).set(auth('admin')).expect(409);
      // El blanco ya no lo usa nadie; el largo de 40 tampoco.
      await http.delete(`/api/colors/${blanco}`).set(auth('admin')).expect(204);
      await http.delete(`/api/stem-lengths/${l40}`).set(auth('admin')).expect(204);
      // Al borrar el producto, la opción queda libre.
      await http.delete(`/api/products/${productId}`).set(auth('admin')).expect(204);
      await http.delete(`/api/colors/${rojo}`).set(auth('admin')).expect(204);
    });

    it('GET /products/published no cambia de forma', async () => {
      const res = await http.get('/api/products/published').expect(200);
      expect(res.body).toEqual({ products: [] });
    });
  });
});

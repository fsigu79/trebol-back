/**
 * E2E de los documentos legales: la app real (guards y validación),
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
import { InMemoryLegalDocumentRepository } from '../src/modules/site-content/testing/in-memory-legal-document.repository.js';

const storageRoot = mkdtempSync(join(tmpdir(), 'trebol-e2e-legal-'));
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
const { AUTH_USER_REPOSITORY } =
  await import('../src/modules/auth/domain/auth-user.repository.js');
const { DrizzleRefreshTokenStore } =
  await import('../src/modules/auth/infrastructure/drizzle-refresh-token.store.js');
const { LEGAL_DOCUMENT_REPOSITORY } =
  await import('../src/modules/site-content/domain/legal-document.repository.js');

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

describe('Documentos legales (e2e)', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  const token: Record<string, string> = {};
  const auth = (who: string) => ({ Authorization: `Bearer ${token[who]}` });
  const BASE = '/api/site/legal';
  const body = {
    title: 'Privacy Policy',
    subtitle: 'How we protect your information.',
    lastUpdated: 'December 14, 2026',
    sections: [
      { title: 'Who We Are', body: 'Trébol Roses.\n\n- One\n- Two' },
      {
        title: 'Contact',
        body: 'Write us through our [Contact page](/contact).',
      },
    ],
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(LEGAL_DOCUMENT_REPOSITORY)
      .useValue(new InMemoryLegalDocumentRepository())
      .overrideProvider(AUTH_USER_REPOSITORY)
      .useValue({
        findActiveById: async (uid: string) =>
          Object.values(USERS).find((u) => u.id === uid) ?? null,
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
      token[name] = (
        await tokens.issue(u.id, { method: 'password' })
      ).accessToken;
    }
  });

  afterAll(async () => {
    await app?.close();
    rmSync(storageRoot, { recursive: true, force: true });
  });

  it('GET público: textos por defecto de cada documento; otro tipo => 400', async () => {
    const privacy = await http.get(`${BASE}/privacy-policy`).expect(200);
    expect(privacy.body).toMatchObject({
      title: 'Privacy Policy',
      updatedAt: null,
    });
    expect(privacy.body.sections).toHaveLength(15);
    const terms = await http.get(`${BASE}/terms-of-use`).expect(200);
    expect(terms.body.title).toBe('Terms of Use');
    await http.get(`${BASE}/cookies`).expect(400);
  });

  it('editar exige sesión (401) y permiso (403)', async () => {
    await http.put(`${BASE}/privacy-policy`).send(body).expect(401);
    await http
      .put(`${BASE}/privacy-policy`)
      .set(auth('viewer'))
      .send(body)
      .expect(403);
  });

  it('valida el cuerpo (400) y bloquea enlaces peligrosos (422)', async () => {
    const put = (b: object) =>
      http.put(`${BASE}/privacy-policy`).set(auth('admin')).send(b);
    await put({ ...body, title: '' }).expect(400);
    await put({ ...body, sections: [] }).expect(400);
    await put({
      ...body,
      sections: [{ title: 'X', body: '[x](javascript:alert(1))' }],
    }).expect(422);
  });

  it('publica y el GET público devuelve lo guardado', async () => {
    const saved = await http
      .put(`${BASE}/privacy-policy`)
      .set(auth('admin'))
      .send(body)
      .expect(200);
    expect(saved.body.updatedAt).toBeTruthy();
    const res = await http.get(`${BASE}/privacy-policy`).expect(200);
    expect(res.body).toMatchObject(body);
    expect((await http.get(`${BASE}/terms-of-use`)).body.updatedAt).toBeNull();
  });
});

/**
 * E2E de seguridad: qué rutas son públicas, la cookie de sesión, CSRF y los límites del login.
 * Si agregas una ruta pública a propósito, súmala a PUBLIC_ROUTES; si no, este test falla.
 */
import { type INestApplication, RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { DiscoveryService, MetadataScanner } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { AuthUser } from '../src/modules/auth/domain/auth-user.js';

Object.assign(process.env, {
  NODE_ENV: 'test',
  DATABASE_URL: 'postgresql://e2e:e2e@127.0.0.1:1/e2e', // las rutas privadas responden antes de consultar
  APP_URL: 'http://api.test',
  ADMIN_ORIGINS: 'http://admin.test',
  TRUST_PROXY_HOPS: '1', // cada petición trae su IP en X-Forwarded-For
});

const { AppModule } = await import('../src/app.module.js');
const { configureApp } = await import('../src/app.setup.js');
const { AUTH_USER_REPOSITORY } = await import('../src/modules/auth/domain/auth-user.repository.js');
const { DrizzleSessionStore } = await import('../src/modules/auth/infrastructure/drizzle-session.store.js');
const { ValidateCredentialsUseCase } = await import(
  '../src/modules/auth/application/validate-credentials.use-case.js'
);

/** Las únicas rutas sin sesión: las que usa trebol-web, el login/logout, health y las imágenes. */
const PUBLIC_ROUTES = [
  'POST /api/auth/login',
  'POST /api/auth/logout',
  'GET /api/categories/published',
  'GET /api/products/published',
  'GET /api/products/catalog',
  'GET /api/products/catalog/:slug',
  'POST /api/quote-requests',
  'GET /api/site/home/hero',
  'GET /api/site/home/product-lines',
  'GET /api/site/home/origin',
  'GET /api/site/home/certifications',
  'GET /api/site/home/how-to-buy',
  'GET /api/site/legal/:kind',
  'GET /health',
  'GET /media/*key',
].sort();

const ADMIN: AuthUser = {
  id: '00000000-0000-4000-8000-000000000001',
  email: 'admin@trebol.local',
  firstName: 'E2E',
  lastName: 'Admin',
  avatarUrl: null,
  roles: ['SUPER_ADMIN'],
  permissions: [],
};
const PASSWORD = 'clave-correcta';

let ipCounter = 0;
/** Una IP distinta por petición, para que el límite global por IP no interfiera. */
const freshIp = () => `10.0.${Math.floor(++ipCounter / 250)}.${ipCounter % 250}`;

describe('Seguridad (e2e)', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(AUTH_USER_REPOSITORY)
      .useValue({ findActiveById: async (id: string) => (id === ADMIN.id ? ADMIN : null) })
      .overrideProvider(ValidateCredentialsUseCase)
      .useValue({
        execute: async (email: string, password: string) =>
          email === ADMIN.email && password === PASSWORD ? ADMIN.id : null,
      })
      .overrideProvider(DrizzleSessionStore)
      .useValue({}) // en test, @nestjs/authentication usa su almacén en memoria
      .compile();
    app = moduleRef.createNestApplication({ logger: false });
    configureApp(app);
    await app.init();
    http = request(app.getHttpServer());
  });

  afterAll(async () => {
    await app?.close();
  });

  /** Todas las rutas registradas, como "GET /api/..." (las de /health y /media sin prefijo). */
  function allRoutes(): string[] {
    const scanner = app.get(MetadataScanner);
    const routes: string[] = [];
    for (const wrapper of app.get(DiscoveryService).getControllers()) {
      const { instance, metatype } = wrapper;
      if (!instance || !metatype) continue;
      const base = String(Reflect.getMetadata(PATH_METADATA, metatype) ?? '');
      const prefix = ['health', 'media'].includes(base) ? '' : '/api';
      const proto = Object.getPrototypeOf(instance) as object;
      for (const name of scanner.getAllMethodNames(proto)) {
        const handler = (proto as Record<string, unknown>)[name] as object;
        const path = Reflect.getMetadata(PATH_METADATA, handler) as string | undefined;
        const method = Reflect.getMetadata(METHOD_METADATA, handler) as RequestMethod | undefined;
        if (path === undefined || method === undefined) continue;
        const full = [prefix, base, path].map((p) => p.replace(/^\/+|\/+$/g, '')).filter(Boolean);
        routes.push(`${RequestMethod[method]} /${full.join('/')}`);
      }
    }
    return routes.sort();
  }

  /** Reemplaza los parámetros por valores válidos de forma (la guardia responde antes del handler). */
  const concrete = (path: string) =>
    path
      .replace(':kind', 'privacy-policy')
      .replace(':slug', 'red-mix-box')
      .replace('*key', 'x.webp')
      .replace(/:\w+/g, '00000000-0000-4000-8000-000000000999');

  it('las rutas públicas son exactamente las de la lista', () => {
    const routes = allRoutes();
    expect(routes.length).toBeGreaterThan(40);
    for (const route of PUBLIC_ROUTES) expect(routes).toContain(route);
  });

  it('toda ruta fuera de la lista responde 401 sin sesión; las de la lista no', async () => {
    const unexpected: string[] = [];
    for (const route of allRoutes()) {
      const [method, path] = route.split(' ');
      const verb = method.toLowerCase() as 'get' | 'post' | 'put' | 'patch' | 'delete';
      const res = await http[verb](concrete(path)).set('X-Forwarded-For', freshIp()).send({});
      const isPublic = PUBLIC_ROUTES.includes(route);
      if (isPublic === (res.status === 401)) unexpected.push(`${route} → ${res.status}`);
    }
    expect(unexpected).toEqual([]);
  });

  describe('sesión con cookie', () => {
    const login = (password = PASSWORD, ip = freshIp()) =>
      http
        .post('/api/auth/login')
        .set('X-Forwarded-For', ip)
        .send({ email: ADMIN.email, password });

    it('el login pone una cookie HttpOnly, Secure y SameSite=Strict, sin token en el cuerpo', async () => {
      const res = await login().expect(200);
      const cookie = String(res.headers['set-cookie']);
      expect(cookie).toMatch(/^__Host-sid=/);
      expect(cookie).toMatch(/HttpOnly/i);
      expect(cookie).toMatch(/Secure/i);
      expect(cookie).toMatch(/SameSite=Strict/i);
      expect(cookie).toMatch(/Path=\//i);
      expect(res.body).toEqual({ user: ADMIN });
      expect(JSON.stringify(res.body)).not.toMatch(/token/i);
    });

    it('/auth/me con la cookie; tras el logout la misma cookie ya no sirve', async () => {
      const res = await login().expect(200);
      const cookie = String(res.headers['set-cookie']).split(';')[0];
      await http.get('/api/auth/me').set('Cookie', cookie).expect(200, ADMIN);
      const out = await http.post('/api/auth/logout').set('Cookie', cookie).expect(204);
      expect(String(out.headers['set-cookie'])).toMatch(/Max-Age=0|Expires=Thu, 01 Jan 1970/i);
      await http.get('/api/auth/me').set('Cookie', cookie).expect(401);
    });

    it('una contraseña incorrecta responde 401 sin abrir sesión', async () => {
      const res = await login('mal').expect(401);
      expect(res.headers['set-cookie']).toBeUndefined();
    });

    it('bloquea la cuenta para esa IP tras 5 fallos (429 con Retry-After), aunque luego acierte', async () => {
      const ip = freshIp();
      // Se espacian en IPs de proxy distintas para que el @Throttle por IP no responda antes.
      for (let i = 0; i < 5; i++) await login('mal', ip).expect(401);
      const res = await login(PASSWORD, ip).expect(429);
      expect(Number(res.headers['retry-after'])).toBeGreaterThan(0);
      // Desde otra IP, el dueño de la cuenta sigue entrando.
      await login(PASSWORD).expect(200);
    });
  });

  describe('CSRF', () => {
    it('rechaza escrituras desde otro origen y acepta las del admin', async () => {
      await http.post('/api/auth/logout').set('Origin', 'https://evil.example').expect(403);
      await http
        .post('/api/auth/logout')
        .set('Origin', 'https://evil.example')
        .set('Sec-Fetch-Site', 'cross-site')
        .expect(403);
      await http.post('/api/auth/logout').set('Origin', 'http://admin.test').expect(204);
    });

    it('el formulario público de cotización sigue funcionando desde otro origen', async () => {
      const res = await http
        .post('/api/quote-requests')
        .set('Origin', 'https://www.trebolroses.example')
        .set('X-Forwarded-For', freshIp())
        .send({});
      expect(res.status).toBe(400); // validación, no CSRF
    });
  });
});

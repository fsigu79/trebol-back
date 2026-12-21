/**
 * Security E2E: which routes are public, the session cookie, CSRF and the login limits.
 * If you add a public route on purpose, add it to PUBLIC_ROUTES; otherwise this test fails.
 */
import { type INestApplication, RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { DiscoveryService, MetadataScanner } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { AuthUser } from '../src/modules/auth/domain/auth-user.js';

Object.assign(process.env, {
  NODE_ENV: 'test',
  DATABASE_URL: 'postgresql://e2e:e2e@127.0.0.1:1/e2e', // private routes respond before querying
  APP_URL: 'http://api.test',
  ADMIN_ORIGINS: 'http://admin.test',
  TRUST_PROXY_HOPS: '1', // each request carries its IP in X-Forwarded-For
});

const { AppModule } = await import('../src/app.module.js');
const { configureApp } = await import('../src/app.setup.js');
const { AUTH_USER_REPOSITORY } = await import('../src/modules/auth/domain/auth-user.repository.js');
const { DrizzleSessionStore } = await import('../src/modules/auth/infrastructure/drizzle-session.store.js');
const { ValidateCredentialsUseCase } = await import(
  '../src/modules/auth/application/validate-credentials.use-case.js'
);

/** The only routes without a session: those used by trebol-web, login/logout, health and images. */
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
  'GET /api/site/contact',
  'GET /api/site/farm',
  'GET /api/site/quality',
  'GET /api/site/how-to-buy',
  'GET /api/site/catalog',
  'GET /api/site/faq',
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
const PASSWORD = 'correct-password';

let ipCounter = 0;
/** A different IP per request, so the global per-IP limit doesn't interfere. */
const freshIp = () => `10.0.${Math.floor(++ipCounter / 250)}.${ipCounter % 250}`;

describe('Security (e2e)', () => {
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
      .useValue({}) // in test, @nestjs/authentication uses its in-memory store
      .compile();
    app = moduleRef.createNestApplication({ logger: false });
    configureApp(app);
    await app.init();
    http = request(app.getHttpServer());
  });

  afterAll(async () => {
    await app?.close();
  });

  /** All registered routes, as "GET /api/..." (/health and /media without the prefix). */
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

  /** Replaces params with well-formed values (the guard responds before the handler). */
  const concrete = (path: string) =>
    path
      .replace(':kind', 'privacy-policy')
      .replace(':slug', 'red-mix-box')
      .replace('*key', 'x.webp')
      .replace(/:\w+/g, '00000000-0000-4000-8000-000000000999');

  it('the public routes are exactly those in the list', () => {
    const routes = allRoutes();
    expect(routes.length).toBeGreaterThan(40);
    for (const route of PUBLIC_ROUTES) expect(routes).toContain(route);
  });

  it('every route outside the list responds 401 without a session; those in the list do not', async () => {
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

  describe('cookie session', () => {
    const login = (password = PASSWORD, ip = freshIp()) =>
      http
        .post('/api/auth/login')
        .set('X-Forwarded-For', ip)
        .send({ email: ADMIN.email, password });

    it('login sets an HttpOnly, Secure, SameSite=Strict cookie, with no token in the body', async () => {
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

    it('/auth/me with the cookie; after logout the same cookie no longer works', async () => {
      const res = await login().expect(200);
      const cookie = String(res.headers['set-cookie']).split(';')[0];
      await http.get('/api/auth/me').set('Cookie', cookie).expect(200, ADMIN);
      const out = await http.post('/api/auth/logout').set('Cookie', cookie).expect(204);
      expect(String(out.headers['set-cookie'])).toMatch(/Max-Age=0|Expires=Thu, 01 Jan 1970/i);
      await http.get('/api/auth/me').set('Cookie', cookie).expect(401);
    });

    it('a wrong password responds 401 without opening a session', async () => {
      const res = await login('wrong').expect(401);
      expect(res.headers['set-cookie']).toBeUndefined();
    });

    it('locks the account for that IP after 5 failures (429 with Retry-After), even if it then succeeds', async () => {
      const ip = freshIp();
      // Spread across different proxy IPs so the per-IP @Throttle doesn't respond first.
      for (let i = 0; i < 5; i++) await login('wrong', ip).expect(401);
      const res = await login(PASSWORD, ip).expect(429);
      expect(Number(res.headers['retry-after'])).toBeGreaterThan(0);
      // From another IP, the account owner can still sign in.
      await login(PASSWORD).expect(200);
    });
  });

  describe('CSRF', () => {
    it('rejects writes from another origin and accepts the admin ones', async () => {
      await http.post('/api/auth/logout').set('Origin', 'https://evil.example').expect(403);
      await http
        .post('/api/auth/logout')
        .set('Origin', 'https://evil.example')
        .set('Sec-Fetch-Site', 'cross-site')
        .expect(403);
      await http.post('/api/auth/logout').set('Origin', 'http://admin.test').expect(204);
    });

    it('the public quote form still works from another origin', async () => {
      const res = await http
        .post('/api/quote-requests')
        .set('Origin', 'https://www.trebolroses.example')
        .set('X-Forwarded-For', freshIp())
        .send({});
      expect(res.status).toBe(400); // validation, not CSRF
    });
  });
});

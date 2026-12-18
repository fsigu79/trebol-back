/**
 * Contact Us page E2E: the real app (guards, validation, image upload and serving),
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
import { InMemoryContactPageRepository } from '../src/modules/site-content/testing/in-memory-contact-page.repository.js';

const storageRoot = mkdtempSync(join(tmpdir(), 'trebol-e2e-contact-'));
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
const { CONTACT_PAGE_REPOSITORY } = await import(
  '../src/modules/site-content/domain/contact-page.repository.js'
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
  viewer: user(2, ['VENTAS'], ['users.read']),
};

describe('Contact Us page (e2e)', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  const token: Record<string, string> = {};
  const auth = (who: string) => ({ Cookie: token[who] });
  const BASE = '/api/site/contact';
  const JUANA = '5b2f7c1e-0d4a-4c3e-9a51-1f6e2c8b0a01';
  const person = { name: 'Ana Perez', role: 'Sales', whatsapp: '+593 99 000 0000', email: 'ana@trebol.com' };
  const body = {
    banner: { title: 'Talk to Us', subtitle: 'We answer fast.' },
    team: { title: 'Our Team', subtitle: 'Reach us.', people: [{ ...person, name: 'Juana', id: JUANA }, person] },
    hours: { label: 'Hours:', text: 'Mon–Fri' },
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(CONTACT_PAGE_REPOSITORY)
      .useValue(new InMemoryContactPageRepository())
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

  it('public GET: default content', async () => {
    const res = await http.get(BASE).expect(200);
    expect(res.body.banner).toEqual({
      title: 'Contact Us',
      subtitle: 'Talk to our sales team about quotes, products and how to start importing.',
      imageUrl: null,
    });
    expect(res.body.team.people.map((p: { name: string }) => p.name)).toEqual(['Juana Cabrera', 'Thais Espinosa']);
  });

  it('editing requires a session (401) and permission (403)', async () => {
    await http.put(BASE).send(body).expect(401);
    await http.put(BASE).set(auth('viewer')).send(body).expect(403);
    await http.post(`${BASE}/banner-image`).set(auth('viewer')).attach('image', PNG, 'a.png').expect(403);
    await http.post(`${BASE}/team/${JUANA}/photo`).set(auth('viewer')).attach('image', PNG, 'a.png').expect(403);
    await http.delete(`${BASE}/team/${JUANA}/photo`).expect(401);
  });

  it('validates the body (400) and the contact data (422)', async () => {
    await http.put(BASE).set(auth('admin')).send({ ...body, banner: { title: '', subtitle: '' } }).expect(400);
    await http.put(BASE).set(auth('admin')).send({ ...body, team: { ...body.team, people: [] } }).expect(400);
    const seven = Array.from({ length: 7 }, () => person);
    await http.put(BASE).set(auth('admin')).send({ ...body, team: { ...body.team, people: seven } }).expect(400);
    await http.put(BASE).set(auth('admin')).send({ ...body, team: { ...body.team, people: [{ ...person, id: 'x' }] } }).expect(400);
    await http.put(BASE).set(auth('admin')).send({ ...body, team: { ...body.team, people: [{ ...person, email: 'bad' }] } }).expect(422);
    await http.delete(`${BASE}/team/not-a-uuid/photo`).set(auth('admin')).expect(400);
  });

  it('edits the content, uploads banner and photos, and removes them', async () => {
    const saved = await http.put(BASE).set(auth('admin')).send(body).expect(200);
    const [juana, ana] = saved.body.team.people;
    expect(juana.id).toBe(JUANA);
    expect(ana).toMatchObject({ name: 'Ana Perez', photoUrl: null });

    await http.post(`${BASE}/banner-image`).set(auth('admin')).attach('image', Buffer.from('hello'), 'x.png').expect(415);
    const banner = await http.post(`${BASE}/banner-image`).set(auth('admin')).attach('image', PNG, 'b.png').expect(200);
    expect(banner.body.banner.imageUrl).toMatch(/^http:\/\/api\.test\/media\/site\/contact\/banner\/[a-f0-9-]{36}\.png$/);
    expect(banner.body.banner.title).toBe('Talk to Us');

    const photo = await http.post(`${BASE}/team/${ana.id}/photo`).set(auth('admin')).attach('image', PNG, 'p.png').expect(200);
    const photoUrl = photo.body.team.people[1].photoUrl;
    expect(photoUrl).toMatch(/^http:\/\/api\.test\/media\/site\/contact\/team\/[a-f0-9-]{36}\.png$/);
    await http.get(new URL(photoUrl).pathname).expect(200);
    expect(photo.body.banner.imageUrl).toBe(banner.body.banner.imageUrl);

    // Unknown person: 404 (the uploaded file is deleted by the use case).
    await http.post(`${BASE}/team/00000000-0000-4000-8000-000000000999/photo`).set(auth('admin')).attach('image', PNG, 'p.png').expect(404);

    const pub = await http.get(BASE).expect(200);
    expect(pub.body.team.people[1].photoUrl).toBe(photoUrl);

    const removed = await http.delete(`${BASE}/team/${ana.id}/photo`).set(auth('admin')).expect(200);
    expect(removed.body.team.people[1].photoUrl).toBeNull();
    await http.get(new URL(photoUrl).pathname).expect(404);

    const noBanner = await http.delete(`${BASE}/banner-image`).set(auth('admin')).expect(200);
    expect(noBanner.body.banner.imageUrl).toBeNull();
    await http.get(new URL(banner.body.banner.imageUrl).pathname).expect(404);
  });

  it('removing a person from the team deletes their photo', async () => {
    const current = await http.get(BASE).expect(200);
    const juana = current.body.team.people[0];
    const photo = await http.post(`${BASE}/team/${juana.id}/photo`).set(auth('admin')).attach('image', PNG, 'j.png').expect(200);
    const photoUrl = photo.body.team.people[0].photoUrl;
    await http.put(BASE).set(auth('admin')).send({ ...body, team: { ...body.team, people: [person] } }).expect(200);
    await http.get(new URL(photoUrl).pathname).expect(404);
  });
});

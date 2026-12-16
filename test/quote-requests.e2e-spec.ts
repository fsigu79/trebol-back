/**
 * Quote request E2E: the real app (guards, validation, submission limit),
 * with in-memory repositories instead of PostgreSQL. The published product is created through the API.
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
import { InMemoryQuoteRequestRepository } from '../src/modules/quote-requests/testing/in-memory-quote-request.repository.js';

const storageRoot = mkdtempSync(join(tmpdir(), 'trebol-e2e-quotes-'));
Object.assign(process.env, {
  NODE_ENV: 'test',
  DATABASE_URL: 'postgresql://e2e:e2e@127.0.0.1:1/e2e', // never used: there are no real queries
  APP_URL: 'http://api.test',
  STORAGE_ROOT: storageRoot,
  // High limit: several submissions per test from the same IP. The last test lowers it to see the 429.
  QUOTE_REQUESTS_RATE_LIMIT: '1000',
});

const { AppModule } = await import('../src/app.module.js');
const { configureApp } = await import('../src/app.setup.js');
const { AUTH_USER_REPOSITORY } = await import('../src/modules/auth/domain/auth-user.repository.js');
const { DrizzleSessionStore } = await import(
  '../src/modules/auth/infrastructure/drizzle-session.store.js'
);
const { PRODUCT_REPOSITORY } = await import('../src/modules/products/domain/product.repository.js');
const { QUOTE_REQUEST_REPOSITORY } = await import(
  '../src/modules/quote-requests/domain/quote-request.repository.js'
);

/** Valid 1×1 PNG. */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);
const UNKNOWN = '99999999-9999-4999-8999-999999999999';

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
  reader: user(2, ['VENTAS'], ['quote-requests.read']),
};

describe('Quote requests (e2e)', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  const products = new InMemoryProductRepository();
  const quotes = new InMemoryQuoteRequestRepository();
  const token: Record<string, string> = {};
  const auth = (who: string) => ({ Cookie: token[who] });
  let productId = '';
  let draftId = '';
  let quoteId = '';

  const body = (overrides: Record<string, unknown> = {}) => ({
    firstName: '  Jane ',
    lastName: 'Doe',
    company: '',
    email: ' Jane@Bloom.CO ',
    country: 'US',
    phone: '+13055550123',
    importsFromEcuador: true,
    productIds: [productId, productId],
    ...overrides,
  });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PRODUCT_REPOSITORY)
      .useValue(products)
      .overrideProvider(QUOTE_REQUEST_REPOSITORY)
      .useValue(quotes)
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

    // One published product (active and with a photo) and one draft, created through the admin API.
    const created = await http.post('/api/products').set(auth('admin')).send({ name: 'Freedom Rose' }).expect(201);
    productId = created.body.id;
    await http.post(`/api/products/${productId}/images`).set(auth('admin')).attach('image', PNG, 'a.png').expect(200);
    await http.put(`/api/products/${productId}`).set(auth('admin')).send({ name: 'Freedom Rose', isActive: true }).expect(200);
    draftId = (await http.post('/api/products').set(auth('admin')).send({ name: 'Draft' }).expect(201)).body.id;
  });

  afterAll(async () => {
    await app?.close();
    rmSync(storageRoot, { recursive: true, force: true });
  });

  it('POST validates the body: 400 without storing', async () => {
    const bad = [
      body({ firstName: '   ' }),
      body({ email: 'not-an-email' }),
      body({ country: 'us' }),
      body({ phone: '3055550123' }),
      body({ importsFromEcuador: undefined }),
      body({ productIds: [] }),
      body({ productIds: undefined }), // 'quote' (default) still requires products
      body({ type: 'quote', productIds: [] }),
      body({ type: 'other' }),
      body({ type: 'contact' }), // contact with products
      body({ productIds: ['x'] }),
      body({ message: 'x'.repeat(2001) }),
      body({ extra: 1 }),
    ];
    for (const b of bad) await http.post('/api/quote-requests').send(b).expect(400);
    expect(quotes.quotes.size).toBe(0);
  });

  it('POST rejects dangerous text with one message per field (400, without storing)', async () => {
    const cases: [Record<string, unknown>, string][] = [
      [{ firstName: 'Ja\u0007ne' }, 'firstName: First name contains invalid characters.'],
      [{ lastName: 'Doe\u0085' }, 'lastName: Last name contains invalid characters.'],
      [{ firstName: 'Jane\u202Eevil' }, 'firstName: First name contains invalid characters.'],
      [{ lastName: 'Do\u200Be' }, 'lastName: Last name contains invalid characters.'],
      [{ firstName: '<script>alert(1)</script>' }, 'firstName: Use only letters, spaces, apostrophes, periods or hyphens.'],
      [{ lastName: 'Doe 2' }, 'lastName: Use only letters, spaces, apostrophes, periods or hyphens.'],
      [{ firstName: '-Jane' }, 'firstName: Use only letters, spaces, apostrophes, periods or hyphens.'],
      [{ firstName: 'J'.repeat(81) }, 'firstName: First name must be at most 80 characters.'],
      [{ firstName: '   ' }, 'firstName: First name is required.'],
      [{ company: 'Visit https://spam.example' }, 'company: Company cannot contain links.'],
      [{ company: 'www.spam.example' }, 'company: Company cannot contain links.'],
      [{ company: 'Bloom <b>Co</b>' }, 'company: Company cannot contain < or >.'],
      [{ company: 'Bloom\u2066Co' }, 'company: Company contains invalid characters.'],
      [{ company: 'C'.repeat(121) }, 'company: Company must be at most 120 characters.'],
      [{ email: 'jane doe@bloom.co' }, 'email: Enter a valid email address.'],
      [{ email: 'a@b@bloom.co' }, 'email: Enter a valid email address.'],
      [{ email: `${'a'.repeat(65)}@bloom.co` }, 'email: Enter a valid email address.'],
      [{ email: 'ja\u200Dne@bloom.co' }, 'email: Email contains invalid characters.'],
      [{ country: 'ZZ' }, 'country: Select a valid country.'],
      [{ country: 'XX' }, 'country: Select a valid country.'],
      [{ country: 'us' }, 'country: Select a valid country.'],
      [{ phone: '+1305555\u00000123' }, 'phone: Phone contains invalid characters.'],
      [{ phone: '3055550123' }, 'phone: Phone must be in international format, e.g. +13055550123.'],
      [{ message: 'Hello\u0000world' }, 'message: Message contains invalid characters.'],
      [{ message: 'Hello \u202Bworld' }, 'message: Message contains invalid characters.'],
      [{ message: 'm'.repeat(2001) }, 'message: Message must be at most 2000 characters.'],
    ];
    for (const [overrides, message] of cases) {
      const res = await http.post('/api/quote-requests').send(body(overrides)).expect(400);
      expect(res.body.message, JSON.stringify(overrides)).toEqual([message]);
    }
    expect(quotes.quotes.size).toBe(0);
  });

  it('POST accepts names with accents and apostrophes, normalizes to NFC and keeps \\n and \\t in the message', async () => {
    const res = await http
      .post('/api/quote-requests')
      .send(
        body({
          firstName: ' Jose\u0301 Mari\u0301a ', // combining accents (NFD) → NFC
          lastName: "O'Neil-Peña",
          company: 'Flores S.A.',
          country: 'XK',
          message: 'Line 1\r\n\tLine 2',
        }),
      )
      .expect(201);
    expect(quotes.quotes.get(res.body.id)).toMatchObject({
      firstName: 'José María',
      lastName: "O'Neil-Peña",
      company: 'Flores S.A.',
      country: 'XK',
      message: 'Line 1\r\n\tLine 2',
    });
    quotes.quotes.delete(res.body.id); // don't affect the following tests
  });

  it('POST with a body over 100 kB: 413 without storing', async () => {
    await http.post('/api/quote-requests').send(body({ message: 'x'.repeat(110_000) })).expect(413);
    expect(quotes.quotes.size).toBe(0);
  });

  it('POST 422 with the products that are no longer available', async () => {
    const res = await http
      .post('/api/quote-requests')
      .send(body({ productIds: [productId, UNKNOWN, draftId] }))
      .expect(422);
    expect(res.body).toMatchObject({
      message: 'Some products are no longer available.',
      unavailableProductIds: [UNKNOWN, draftId],
    });
    expect(quotes.quotes.size).toBe(0);
  });

  it('honeypot: 201 with the same shape (fake id, number and reference), without storing', async () => {
    const res = await http.post('/api/quote-requests').send(body({ website: 'spam' })).expect(201);
    expect(Object.keys(res.body).sort()).toEqual(['createdAt', 'id', 'number', 'reference']);
    expect(res.body.id).toEqual(expect.any(String));
    expect(res.body.number).toEqual(expect.any(Number));
    expect(res.body.reference).toMatch(/^TR-\d{5,}$/);
    expect(quotes.quotes.size).toBe(0);
  });

  it('public POST: 201 { id, createdAt, number, reference } with clean data and a copy of the product', async () => {
    const res = await http.post('/api/quote-requests').send(body({ website: '' })).expect(201);
    expect(Object.keys(res.body).sort()).toEqual(['createdAt', 'id', 'number', 'reference']);
    quoteId = res.body.id;
    const saved = quotes.quotes.get(quoteId)!;
    expect(res.body).toMatchObject({ number: saved.number, reference: `TR-${String(saved.number).padStart(5, '0')}` });
    expect(saved).toMatchObject({ firstName: 'Jane', email: 'jane@bloom.co', company: null, message: null });
    expect(saved.items).toEqual([
      { productId, productName: 'Freedom Rose', productSlug: 'freedom-rose', categoryName: null },
    ]);
  });

  it('admin: listing and viewing require quote-requests.read', async () => {
    await http.get('/api/quote-requests').expect(401);
    const list = await http.get('/api/quote-requests').set(auth('reader')).expect(200);
    expect(list.body).toMatchObject({
      total: 1,
      page: 1,
      pageSize: 20,
      counts: { new: 1, in_progress: 0, closed: 0 },
      typeCounts: { quote: 1, contact: 0 },
    });
    const { number, reference } = quotes.quotes.get(quoteId)!;
    expect(list.body.items[0]).toMatchObject({ id: quoteId, number, reference, type: 'quote', status: 'new', itemCount: 1, country: 'US' });
    expect(list.body.items[0]).not.toHaveProperty('items');
    await http.get('/api/quote-requests?pageSize=101').set(auth('reader')).expect(400);
    await http.get('/api/quote-requests?status=other').set(auth('reader')).expect(400);

    const detail = await http.get(`/api/quote-requests/${quoteId}`).set(auth('reader')).expect(200);
    expect(detail.body).toMatchObject({ id: quoteId, number, reference, type: 'quote', phone: '+13055550123', importsFromEcuador: true });
    expect(detail.body.items).toEqual([
      {
        productId,
        productName: 'Freedom Rose',
        productSlug: 'freedom-rose',
        categoryName: null,
        product: {
          id: productId,
          isPublished: true,
          imageUrl: expect.any(String),
          colors: [],
          stemLengths: [],
          boxes: [],
          specs: [],
        },
      },
    ]);
    await http.get(`/api/quote-requests/${UNKNOWN}`).set(auth('reader')).expect(404);
    await http.get('/api/quote-requests/no-uuid').set(auth('reader')).expect(400);
  });

  it('POST type contact: 201 without products (missing or []), without checking the catalog', async () => {
    const contact = { type: 'contact', message: 'Do you ship to Miami?' };
    const res = await http.post('/api/quote-requests').send(body({ ...contact, productIds: undefined })).expect(201);
    expect(Object.keys(res.body).sort()).toEqual(['createdAt', 'id', 'number', 'reference']);
    // Same series as quotes: the next number.
    expect(res.body.number).toBe(quotes.quotes.get(quoteId)!.number + 1);
    const second = await http.post('/api/quote-requests').send(body({ ...contact, productIds: [] })).expect(201);
    expect(quotes.quotes.get(res.body.id)).toMatchObject({
      type: 'contact',
      email: 'jane@bloom.co',
      message: 'Do you ship to Miami?',
      itemCount: 0,
      items: [],
    });

    const detail = await http.get(`/api/quote-requests/${res.body.id}`).set(auth('reader')).expect(200);
    expect(detail.body).toMatchObject({ type: 'contact', itemCount: 0, items: [] });

    // Type filter: total respects the filter; counts and typeCounts are global.
    const contacts = await http.get('/api/quote-requests?type=contact').set(auth('reader')).expect(200);
    expect(contacts.body).toMatchObject({
      total: 2,
      counts: { new: 3, in_progress: 0, closed: 0 },
      typeCounts: { quote: 1, contact: 2 },
    });
    expect(contacts.body.items.map((q: { type: string }) => q.type)).toEqual(['contact', 'contact']);
    const onlyQuotes = await http.get('/api/quote-requests?type=quote&status=new').set(auth('reader')).expect(200);
    expect(onlyQuotes.body).toMatchObject({ total: 1, items: [{ id: quoteId, type: 'quote' }] });
    await http.get('/api/quote-requests?type=other').set(auth('reader')).expect(400);

    // Removed so they don't affect the following tests.
    quotes.quotes.delete(res.body.id);
    quotes.quotes.delete(second.body.id);
  });

  it('admin: changes the status (quote-requests.update) and filters by it', async () => {
    await http.patch(`/api/quote-requests/${quoteId}`).set(auth('reader')).send({ status: 'closed' }).expect(403);
    await http.patch(`/api/quote-requests/${quoteId}`).set(auth('admin')).send({ status: 'other' }).expect(400);
    const res = await http.patch(`/api/quote-requests/${quoteId}`).set(auth('admin')).send({ status: 'in_progress' }).expect(200);
    expect(res.body).toMatchObject({ id: quoteId, status: 'in_progress', items: [expect.any(Object)] });
    const list = await http.get('/api/quote-requests?status=new').set(auth('admin')).expect(200);
    expect(list.body).toMatchObject({ items: [], total: 0, counts: { new: 0, in_progress: 1, closed: 0 } });
    await http.patch(`/api/quote-requests/${UNKNOWN}`).set(auth('admin')).send({ status: 'closed' }).expect(404);
  });

  it('admin: deletes (quote-requests.delete) with 204; then 404', async () => {
    await http.delete(`/api/quote-requests/${quoteId}`).set(auth('reader')).expect(403);
    await http.delete(`/api/quote-requests/${quoteId}`).set(auth('admin')).expect(204);
    await http.get(`/api/quote-requests/${quoteId}`).set(auth('admin')).expect(404);
    await http.delete(`/api/quote-requests/${quoteId}`).set(auth('admin')).expect(404);
  });

  it('POST has a per-IP submission limit: 429 when exceeded', async () => {
    process.env.QUOTE_REQUESTS_RATE_LIMIT = '1'; // there were already several submissions from this IP
    try {
      const res = await http.post('/api/quote-requests').send(body()).expect(429);
      expect(res.headers['retry-after']).toBeDefined();
    } finally {
      process.env.QUOTE_REQUESTS_RATE_LIMIT = '1000';
    }
  });
});

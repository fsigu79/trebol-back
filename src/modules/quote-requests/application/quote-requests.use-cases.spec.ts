import { describe, expect, it, vi } from 'vitest';
import { BusinessRuleError, NotFoundError } from '../../../shared/domain/domain.error.js';
import {
  InMemoryProductCatalog,
  InMemoryQuoteRequestRepository,
} from '../testing/in-memory-quote-request.repository.js';
import {
  DeleteQuoteRequestUseCase,
  GetQuoteRequestStatsUseCase,
  GetQuoteRequestUseCase,
  ListQuoteRequestsUseCase,
  SubmitQuoteRequestUseCase,
  UpdateQuoteRequestStatusUseCase,
  type QuoteRequestInput,
} from './quote-requests.use-cases.js';

const ROSE = '11111111-1111-4111-8111-111111111111';
const MIX = '22222222-2222-4222-8222-222222222222';
const GONE = '33333333-3333-4333-8333-333333333333';
const HIDDEN = '44444444-4444-4444-8444-444444444444';

function setup() {
  const repo = new InMemoryQuoteRequestRepository();
  const catalog = new InMemoryProductCatalog()
    .add({ id: ROSE, name: 'Freedom Rose', slug: 'freedom-rose', categoryName: 'Roses' })
    .add({ id: MIX, name: 'Mix Box', slug: 'mix-box', categoryName: null });
  const notifier = { notifyNew: vi.fn(async () => undefined) };
  return {
    repo,
    catalog,
    notifier,
    submit: new SubmitQuoteRequestUseCase(repo, catalog, notifier),
    list: new ListQuoteRequestsUseCase(repo),
    get: new GetQuoteRequestUseCase(repo, catalog),
    setStatus: new UpdateQuoteRequestStatusUseCase(repo, catalog),
    remove: new DeleteQuoteRequestUseCase(repo),
    stats: new GetQuoteRequestStatsUseCase(repo),
  };
}

const input = (overrides: Partial<QuoteRequestInput> = {}): QuoteRequestInput => ({
  firstName: 'Jane',
  lastName: 'Doe',
  company: 'Bloom & Co',
  email: 'jane@bloom.co',
  country: 'US',
  phone: '+13055550123',
  importsFromEcuador: true,
  message: null,
  productIds: [ROSE],
  ...overrides,
});

describe('Quote requests', () => {
  it('stores the contact and a copy of each product, in the chosen order', async () => {
    const { submit, get, catalog } = setup();
    const res = await submit.execute(input({ productIds: [MIX, ROSE] }));
    expect(Object.keys(res).sort()).toEqual(['createdAt', 'id', 'number', 'reference']);
    expect(res).toMatchObject({ number: 1, reference: 'TR-00001' });
    // Renaming the product afterwards doesn't change the request.
    catalog.published.get(ROSE)!.name = 'Renamed';
    const quote = await get.execute(res.id);
    expect(quote).toMatchObject({ type: 'quote', firstName: 'Jane', company: 'Bloom & Co', status: 'new', itemCount: 2 });
    expect(quote.items.map(({ product: _, ...copy }) => copy)).toEqual([
      { productId: MIX, productName: 'Mix Box', productSlug: 'mix-box', categoryName: null },
      { productId: ROSE, productName: 'Freedom Rose', productSlug: 'freedom-rose', categoryName: 'Roses' },
    ]);
  });

  it('opening it and changing its status bring the current details of each product (null if deleted)', async () => {
    const { submit, get, setStatus, catalog } = setup();
    const res = await submit.execute(input({ productIds: [ROSE, MIX] }));
    const rose = {
      id: ROSE,
      isPublished: false,
      imageUrl: 'https://cdn/rose.png',
      colors: [{ name: 'Deep red', hex: '#B91C1C' }],
      stemLengths: [{ label: '60 cm', detail: null }],
      boxes: [{ name: 'QB', detail: 'Quarter box', stemsPerBox: 100 }],
      specs: [{ label: 'Head size', value: '5.5 - 6.0 cm' }],
    };
    catalog.references.set(ROSE, rose);
    catalog.published.delete(MIX);
    const findReferences = vi.spyOn(catalog, 'findReferences');

    const quote = await get.execute(res.id);
    expect(quote.items.map((i) => [i.productId, i.product])).toEqual([
      [ROSE, rose],
      [MIX, null],
    ]);
    expect(findReferences).toHaveBeenCalledWith([ROSE, MIX]);
    expect((await setStatus.execute(res.id, 'in_progress')).items[0].product).toEqual(rose);
  });

  it('numbers quotes and contact messages in a single series; the number is not reused after deleting', async () => {
    const { submit, get, remove } = setup();
    const first = await submit.execute(input());
    const second = await submit.execute(input({ type: 'contact', productIds: [], message: 'Hi' }));
    expect([first.reference, second.reference]).toEqual(['TR-00001', 'TR-00002']);
    expect(await get.execute(second.id)).toMatchObject({ number: 2, reference: 'TR-00002' });
    await remove.execute(second.id);
    expect((await submit.execute(input())).number).toBe(3);
  });

  it('removes duplicate products keeping the order of first appearance', async () => {
    const { submit, get } = setup();
    const { id } = await submit.execute(input({ productIds: [ROSE, MIX, ROSE, MIX] }));
    expect((await get.execute(id)).items.map((i) => i.productId)).toEqual([ROSE, MIX]);
  });

  it('notifies each stored request, and a failed notice does not fail the submit', async () => {
    const { submit, notifier } = setup();
    const res = await submit.execute(input());
    expect(notifier.notifyNew).toHaveBeenCalledTimes(1);
    expect(notifier.notifyNew).toHaveBeenCalledWith(expect.objectContaining({ id: res.id, reference: 'TR-00001' }));

    notifier.notifyNew.mockRejectedValueOnce(new Error('SMTP down'));
    await expect(submit.execute(input())).resolves.toMatchObject({ reference: 'TR-00002' });
  });

  it('honeypot with text: responds as usual, but does not store', async () => {
    const { submit, repo, notifier } = setup();
    const res = await submit.execute(input({ website: 'http://spam.example', productIds: [GONE] }));
    expect(res.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(res.createdAt).toBeInstanceOf(Date);
    // Same shape as a real submission: fake number and reference.
    expect(Object.keys(res).sort()).toEqual(['createdAt', 'id', 'number', 'reference']);
    expect(res.number).toBeGreaterThanOrEqual(1);
    expect(res.reference).toBe(`TR-${String(res.number).padStart(5, '0')}`);
    expect(repo.quotes.size).toBe(0);
    expect(notifier.notifyNew).not.toHaveBeenCalled();
    // Empty or whitespace = real person.
    await submit.execute(input({ website: '  ' }));
    expect(repo.quotes.size).toBe(1);
  });

  it('422 with the ids that are no longer published (missing or hidden), without storing', async () => {
    const { submit, repo } = setup();
    const error = await submit
      .execute(input({ productIds: [ROSE, GONE, HIDDEN, GONE] }))
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(BusinessRuleError);
    expect((error as BusinessRuleError).message).toBe('Some products are no longer available.');
    expect((error as BusinessRuleError).details).toEqual({ unavailableProductIds: [GONE, HIDDEN] });
    expect(repo.quotes.size).toBe(0);
  });

  it('no products: 422', async () => {
    const { submit } = setup();
    await expect(submit.execute(input({ productIds: [] }))).rejects.toThrow(BusinessRuleError);
  });

  it('contact message: stored without products and without querying the catalog', async () => {
    const { submit, get, catalog } = setup();
    const findPublished = vi.spyOn(catalog, 'findPublished');
    const { id } = await submit.execute(input({ type: 'contact', productIds: [], message: 'Hello' }));
    expect(findPublished).not.toHaveBeenCalled();
    expect(await get.execute(id)).toMatchObject({ type: 'contact', message: 'Hello', itemCount: 0, items: [] });
  });

  it('contact message with products: 422, without storing', async () => {
    const { submit, repo } = setup();
    await expect(submit.execute(input({ type: 'contact', productIds: [ROSE] }))).rejects.toThrow(
      'A contact message cannot include products.',
    );
    expect(repo.quotes.size).toBe(0);
  });

  it('filters by type (and by status at the same time); typeCounts and counts are not filtered', async () => {
    const { submit, list, setStatus } = setup();
    const q1 = await submit.execute(input({ firstName: 'Q1' }));
    await submit.execute(input({ firstName: 'Q2' }));
    const c1 = await submit.execute(input({ firstName: 'C1', type: 'contact', productIds: [] }));
    await setStatus.execute(c1.id, 'closed');
    await setStatus.execute(q1.id, 'closed');

    const contacts = await list.execute({ type: 'contact', page: 1, pageSize: 20 });
    expect(contacts.items.map((q) => q.firstName)).toEqual(['C1']);
    expect(contacts).toMatchObject({
      total: 1,
      counts: { new: 1, in_progress: 0, closed: 2 },
      typeCounts: { quote: 2, contact: 1 },
    });
    const closedQuotes = await list.execute({ type: 'quote', status: 'closed', page: 1, pageSize: 20 });
    expect(closedQuotes.items.map((q) => q.firstName)).toEqual(['Q1']);
    expect(closedQuotes.total).toBe(1);
  });

  it('paginated list, newest first, with status filter and unfiltered counts', async () => {
    const { submit, list, setStatus, repo } = setup();
    const ids: string[] = [];
    for (let i = 0; i < 5; i++) {
      repo.now = () => new Date(Date.UTC(2026, 0, 1 + i));
      ids.push((await submit.execute(input({ firstName: `P${i}`, productIds: [ROSE, MIX] }))).id);
    }
    await setStatus.execute(ids[0], 'closed');
    await setStatus.execute(ids[1], 'in_progress');

    const page1 = await list.execute({ page: 1, pageSize: 2 });
    expect(page1).toMatchObject({
      total: 5,
      page: 1,
      pageSize: 2,
      counts: { new: 3, in_progress: 1, closed: 1 },
      typeCounts: { quote: 5, contact: 0 },
    });
    expect(page1.items[0].type).toBe('quote');
    expect(page1.items.map((q) => q.firstName)).toEqual(['P4', 'P3']);
    expect(page1.items[0].itemCount).toBe(2);
    expect(page1.items[0]).not.toHaveProperty('items');
    expect((await list.execute({ page: 3, pageSize: 2 })).items.map((q) => q.firstName)).toEqual(['P0']);

    const fresh = await list.execute({ status: 'new', page: 1, pageSize: 20 });
    expect(fresh.total).toBe(3);
    expect(fresh.counts).toEqual({ new: 3, in_progress: 1, closed: 1 });
    expect(fresh.items.map((q) => q.firstName)).toEqual(['P4', 'P3', 'P2']);
  });

  it('changes the status and deletes; 404 if it does not exist', async () => {
    const { submit, get, setStatus, remove } = setup();
    const { id } = await submit.execute(input());
    expect((await setStatus.execute(id, 'in_progress')).status).toBe('in_progress');
    expect((await get.execute(id)).status).toBe('in_progress');
    await remove.execute(id);
    await expect(get.execute(id)).rejects.toThrow(NotFoundError);
    await expect(setStatus.execute(id, 'closed')).rejects.toThrow(NotFoundError);
    await expect(remove.execute(id)).rejects.toThrow(NotFoundError);
  });
  it('dashboard summary: 6 months with zeros, top products and countries, importers', async () => {
    const { repo, submit, stats } = setup();
    const at = async (iso: string, over: Partial<QuoteRequestInput>) => {
      repo.now = () => new Date(iso);
      await submit.execute(input(over));
    };
    await at('2026-06-15T12:00:00Z', { productIds: [ROSE] }); // outside the window
    await at('2026-10-02T12:00:00Z', { productIds: [ROSE, MIX] });
    await at('2026-12-01T12:00:00Z', { productIds: [ROSE], country: 'NL', importsFromEcuador: false });
    await at('2026-12-05T12:00:00Z', { type: 'contact', productIds: [], country: 'NL' });

    const result = await stats.execute(new Date('2026-12-14T12:00:00Z'));
    expect(result.months.map((m) => m.month)).toEqual([
      '2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12',
    ]);
    expect(result.months.at(-1)).toEqual({ month: '2026-12', quote: 1, contact: 1 });
    expect(result.months[0]).toEqual({ month: '2026-07', quote: 0, contact: 0 });
    expect(result.topProducts).toEqual([
      { productId: ROSE, name: 'Freedom Rose', requests: 2 },
      { productId: MIX, name: 'Mix Box', requests: 1 },
    ]);
    expect(result.topCountries).toEqual([
      { country: 'NL', requests: 2 },
      { country: 'US', requests: 1 },
    ]);
    expect(result.importsFromEcuador).toEqual({ yes: 2, no: 1 });
  });
});

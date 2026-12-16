import { describe, expect, it } from 'vitest';
import {
  BusinessRuleError,
  ConflictError,
  NotFoundError,
} from '../../../shared/domain/domain.error.js';
import { InMemoryCategoryRepository } from '../testing/in-memory-category.repository.js';
import {
  CreateCategoryUseCase,
  DeleteCategoryUseCase,
  ListCategoriesUseCase,
  ListPublishedCategoriesUseCase,
  RenameCategoryUseCase,
  SetCategoryActiveUseCase,
} from './categories.use-cases.js';

function setup() {
  const repo = new InMemoryCategoryRepository();
  return {
    repo,
    list: new ListCategoriesUseCase(repo),
    published: new ListPublishedCategoriesUseCase(repo),
    create: new CreateCategoryUseCase(repo),
    rename: new RenameCategoryUseCase(repo),
    setActive: new SetCategoryActiveUseCase(repo),
    remove: new DeleteCategoryUseCase(repo),
  };
}

describe('Categories', () => {
  it('creates with a clean name and lists by name', async () => {
    const { create, list } = setup();
    await create.execute('Roses');
    const c = await create.execute('  Mix   boxes ');
    expect(c).toMatchObject({ name: 'Mix boxes', isActive: true, productCount: 0 });
    expect((await list.execute()).map((x) => x.name)).toEqual(['Mix boxes', 'Roses']);
  });

  it('rejects empty, too long or duplicate names (case-insensitive)', async () => {
    const { create, rename } = setup();
    await expect(create.execute('   ')).rejects.toThrow(BusinessRuleError);
    await expect(create.execute('x'.repeat(61))).rejects.toThrow(BusinessRuleError);
    const roses = await create.execute('Roses');
    await expect(create.execute('ROSES')).rejects.toThrow(ConflictError);
    const mix = await create.execute('Mix');
    await expect(rename.execute(mix.id, 'roses')).rejects.toThrow(ConflictError);
    // Changing only the casing of the same category is allowed.
    expect((await rename.execute(roses.id, 'ROSES')).name).toBe('ROSES');
  });

  it('the site only sees active ones, by name and without internal data', async () => {
    const { create, setActive, published } = setup();
    await create.execute('Roses');
    const mix = await create.execute('Mix boxes');
    await create.execute('Bouquets');
    await setActive.execute(mix.id, false);
    const list = await published.execute();
    expect(list.map((c) => c.name)).toEqual(['Bouquets', 'Roses']);
    expect(Object.keys(list[0]).sort()).toEqual(['id', 'name']);
  });

  it('is deactivated and activated again', async () => {
    const { create, setActive, list } = setup();
    const c = await create.execute('Roses');
    expect(await setActive.execute(c.id, false)).toMatchObject({ id: c.id, isActive: false });
    expect((await list.execute())[0].isActive).toBe(false);
    expect((await setActive.execute(c.id, true)).isActive).toBe(true);
  });

  it('renaming, activating or deleting a missing one gives NotFound', async () => {
    const { rename, setActive, remove } = setup();
    const id = '00000000-0000-4000-8000-000000000000';
    await expect(rename.execute(id, 'X')).rejects.toThrow(NotFoundError);
    await expect(setActive.execute(id, false)).rejects.toThrow(NotFoundError);
    await expect(remove.execute(id)).rejects.toThrow(NotFoundError);
  });

  it('does not delete a category used by products', async () => {
    const { repo, create, remove, list } = setup();
    const c = await create.execute('Roses');
    repo.usage.set(c.id, 2);
    await expect(remove.execute(c.id)).rejects.toThrow(/2 products use this category/);
    repo.usage.set(c.id, 0);
    await remove.execute(c.id);
    expect(await list.execute()).toEqual([]);
  });
});

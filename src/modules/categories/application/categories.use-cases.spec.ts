import { describe, expect, it } from 'vitest';
import {
  BusinessRuleError,
  ConflictError,
  NotFoundError,
} from '../../../shared/domain/domain.error.js';
import { InMemoryCategoryRepository } from '../testing/in-memory-category.repository.js';
import {
  CreateCategoryUseCase,
  CreateSectionUseCase,
  DeleteCategoryUseCase,
  DeleteSectionUseCase,
  ListCategoriesUseCase,
  ListPublishedCategoriesUseCase,
  ListSectionsUseCase,
  RenameSectionUseCase,
  ReorderCategoriesUseCase,
  ReorderSectionsUseCase,
  SetCategoryActiveUseCase,
  UpdateCategoryUseCase,
} from './categories.use-cases.js';

function setup() {
  const repo = new InMemoryCategoryRepository();
  const create = new CreateCategoryUseCase(repo);
  return {
    repo,
    list: new ListCategoriesUseCase(repo),
    published: new ListPublishedCategoriesUseCase(repo),
    create: (name: string, sectionId: string | null = null) => create.execute({ name, sectionId }),
    update: new UpdateCategoryUseCase(repo),
    setActive: new SetCategoryActiveUseCase(repo),
    remove: new DeleteCategoryUseCase(repo),
    reorder: new ReorderCategoriesUseCase(repo),
    sections: new ListSectionsUseCase(repo),
    createSection: new CreateSectionUseCase(repo),
    renameSection: new RenameSectionUseCase(repo),
    deleteSection: new DeleteSectionUseCase(repo),
    reorderSections: new ReorderSectionsUseCase(repo),
  };
}

const MISSING = '00000000-0000-4000-8000-000000000000';

describe('Categories', () => {
  it('creates with a clean name; without a section they are listed by name', async () => {
    const { create, list } = setup();
    await create('Roses');
    const c = await create('  Mix   boxes ');
    expect(c).toMatchObject({ name: 'Mix boxes', isActive: true, productCount: 0, sectionId: null });
    expect((await list.execute()).map((x) => x.name)).toEqual(['Mix boxes', 'Roses']);
  });

  it('rejects empty, too long or duplicate names (case-insensitive)', async () => {
    const { create, update } = setup();
    await expect(create('   ')).rejects.toThrow(BusinessRuleError);
    await expect(create('x'.repeat(61))).rejects.toThrow(BusinessRuleError);
    const roses = await create('Roses');
    await expect(create('ROSES')).rejects.toThrow(ConflictError);
    const mix = await create('Mix');
    await expect(update.execute(mix.id, { name: 'roses' })).rejects.toThrow(ConflictError);
    // Changing only the casing of the same category is allowed.
    expect((await update.execute(roses.id, { name: 'ROSES' })).name).toBe('ROSES');
  });

  it('is deactivated and activated again', async () => {
    const { create, setActive, list } = setup();
    const c = await create('Roses');
    expect(await setActive.execute(c.id, false)).toMatchObject({ id: c.id, isActive: false });
    expect((await list.execute())[0].isActive).toBe(false);
    expect((await setActive.execute(c.id, true)).isActive).toBe(true);
  });

  it('updating, activating or deleting a missing one gives NotFound', async () => {
    const { update, setActive, remove } = setup();
    await expect(update.execute(MISSING, { name: 'X' })).rejects.toThrow(NotFoundError);
    await expect(setActive.execute(MISSING, false)).rejects.toThrow(NotFoundError);
    await expect(remove.execute(MISSING)).rejects.toThrow(NotFoundError);
  });

  it('does not delete a category used by products', async () => {
    const { repo, create, remove, list } = setup();
    const c = await create('Roses');
    repo.usage.set(c.id, 2);
    await expect(remove.execute(c.id)).rejects.toThrow(/2 products use this category/);
    repo.usage.set(c.id, 0);
    await remove.execute(c.id);
    expect(await list.execute()).toEqual([]);
  });
});

describe('Menu sections', () => {
  it('sections are created last and reordered; duplicates and missing ones are rejected', async () => {
    const { createSection, renameSection, reorderSections, sections } = setup();
    const roses = await createSection.execute('Roses');
    const flowers = await createSection.execute(' Flowers ');
    expect((await sections.execute()).map((s) => [s.name, s.position])).toEqual([
      ['Roses', 0],
      ['Flowers', 1],
    ]);
    await expect(createSection.execute('roses')).rejects.toThrow(ConflictError);
    await expect(renameSection.execute(MISSING, 'X')).rejects.toThrow(NotFoundError);
    const reordered = await reorderSections.execute([flowers.id, roses.id]);
    expect(reordered.map((s) => s.name)).toEqual(['Flowers', 'Roses']);
    await expect(reorderSections.execute([flowers.id])).rejects.toThrow(BusinessRuleError);
  });

  it('categories go at the end of their section; moving one puts it last in the new one', async () => {
    const { create, update, list, createSection } = setup();
    const roses = await createSection.execute('Roses');
    const fillers = await createSection.execute('Fillers');
    await create('Spray Roses', roses.id);
    const fresh = await create('Fresh-Cut Roses', roses.id);
    await create('Statice', fillers.id);
    await create('Loose');
    expect((await list.execute()).map((c) => c.name)).toEqual(['Spray Roses', 'Fresh-Cut Roses', 'Statice', 'Loose']);
    const moved = await update.execute(fresh.id, { name: 'Fresh-Cut Roses', sectionId: fillers.id });
    expect(moved).toMatchObject({ sectionId: fillers.id, position: 1 });
    // Without sectionId the section doesn't change.
    expect((await update.execute(fresh.id, { name: 'Fresh Cut' })).sectionId).toBe(fillers.id);
    await expect(create('Ghost', MISSING)).rejects.toThrow(NotFoundError);
  });

  it('reorders the categories of one section, and only with all of them', async () => {
    const { create, reorder, createSection } = setup();
    const roses = await createSection.execute('Roses');
    const a = await create('Garden Roses', roses.id);
    const b = await create('Spray Roses', roses.id);
    const after = await reorder.execute(roses.id, [b.id, a.id]);
    expect(after.filter((c) => c.sectionId === roses.id).map((c) => c.name)).toEqual(['Spray Roses', 'Garden Roses']);
    await expect(reorder.execute(roses.id, [a.id])).rejects.toThrow(BusinessRuleError);
    await expect(reorder.execute(MISSING, [])).rejects.toThrow(NotFoundError);
  });

  it('deleting a section leaves its categories without one', async () => {
    const { create, list, createSection, deleteSection } = setup();
    const roses = await createSection.execute('Roses');
    await create('Garden Roses', roses.id);
    await deleteSection.execute(roses.id);
    expect((await list.execute())[0].sectionId).toBeNull();
    await expect(deleteSection.execute(roses.id)).rejects.toThrow(NotFoundError);
  });

  it('the site sees active categories by name, and non-empty sections in order with their categories', async () => {
    const { create, setActive, published, createSection } = setup();
    const roses = await createSection.execute('Roses');
    await createSection.execute('Empty');
    const greenery = await createSection.execute('Greenery');
    await create('Spray Roses', roses.id);
    await create('Garden Roses', roses.id);
    const ruscus = await create('Ruscus', greenery.id);
    await create('Others');
    await setActive.execute(ruscus.id, false);
    const menu = await published.execute();
    expect(menu.categories.map((c) => c.name)).toEqual(['Garden Roses', 'Others', 'Spray Roses']);
    expect(Object.keys(menu.categories[0]).sort()).toEqual(['id', 'name', 'sectionId']);
    // Greenery only had an inactive one and Empty has none: neither is shown.
    expect(menu.sections.map((s) => [s.name, s.categories.map((c) => c.name)])).toEqual([
      ['Roses', ['Spray Roses', 'Garden Roses']],
    ]);
  });
});

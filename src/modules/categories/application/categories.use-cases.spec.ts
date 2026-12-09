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

describe('Categorías', () => {
  it('crea con el nombre limpio y lista por nombre', async () => {
    const { create, list } = setup();
    await create.execute('Rosas');
    const c = await create.execute('  Mix   boxes ');
    expect(c).toMatchObject({ name: 'Mix boxes', isActive: true, productCount: 0 });
    expect((await list.execute()).map((x) => x.name)).toEqual(['Mix boxes', 'Rosas']);
  });

  it('rechaza nombres vacíos, muy largos o repetidos (sin distinguir mayúsculas)', async () => {
    const { create, rename } = setup();
    await expect(create.execute('   ')).rejects.toThrow(BusinessRuleError);
    await expect(create.execute('x'.repeat(61))).rejects.toThrow(BusinessRuleError);
    const rosas = await create.execute('Rosas');
    await expect(create.execute('ROSAS')).rejects.toThrow(ConflictError);
    const mix = await create.execute('Mix');
    await expect(rename.execute(mix.id, 'rosas')).rejects.toThrow(ConflictError);
    // Cambiar solo mayúsculas de la misma categoría sí se permite.
    expect((await rename.execute(rosas.id, 'ROSAS')).name).toBe('ROSAS');
  });

  it('el sitio solo ve las activas, por nombre y sin datos internos', async () => {
    const { create, setActive, published } = setup();
    await create.execute('Rosas');
    const mix = await create.execute('Mix boxes');
    await create.execute('Bouquets');
    await setActive.execute(mix.id, false);
    const list = await published.execute();
    expect(list.map((c) => c.name)).toEqual(['Bouquets', 'Rosas']);
    expect(Object.keys(list[0]).sort()).toEqual(['id', 'name']);
  });

  it('se desactiva y se vuelve a activar', async () => {
    const { create, setActive, list } = setup();
    const c = await create.execute('Rosas');
    expect(await setActive.execute(c.id, false)).toMatchObject({ id: c.id, isActive: false });
    expect((await list.execute())[0].isActive).toBe(false);
    expect((await setActive.execute(c.id, true)).isActive).toBe(true);
  });

  it('renombrar, activar o borrar una que no existe da NotFound', async () => {
    const { rename, setActive, remove } = setup();
    const id = '00000000-0000-4000-8000-000000000000';
    await expect(rename.execute(id, 'X')).rejects.toThrow(NotFoundError);
    await expect(setActive.execute(id, false)).rejects.toThrow(NotFoundError);
    await expect(remove.execute(id)).rejects.toThrow(NotFoundError);
  });

  it('no borra una categoría que usan productos', async () => {
    const { repo, create, remove, list } = setup();
    const c = await create.execute('Rosas');
    repo.usage.set(c.id, 2);
    await expect(remove.execute(c.id)).rejects.toThrow(/2 productos usan esta categoría/);
    repo.usage.set(c.id, 0);
    await remove.execute(c.id);
    expect(await list.execute()).toEqual([]);
  });
});

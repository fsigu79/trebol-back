import { describe, expect, it, vi } from 'vitest';
import type { MediaStorage } from '../../../shared/application/ports/media-storage.port.js';
import {
  BusinessRuleError,
  ConflictError,
  NotFoundError,
} from '../../../shared/domain/domain.error.js';
import { MAX_PRODUCT_IMAGES, slugify } from '../domain/product.js';
import { InMemoryProductRepository } from '../testing/in-memory-product.repository.js';
import {
  AddProductImageUseCase,
  CheckProductSlugUseCase,
  CreateProductUseCase,
  DeleteProductUseCase,
  FindProductReferencesUseCase,
  FindPublishedProductsUseCase,
  GetCatalogProductUseCase,
  ListPublishedProductsUseCase,
  ListCatalogProductsUseCase,
  RemoveProductImageUseCase,
  ReorderProductImagesUseCase,
  ReorderProductsUseCase,
  UpdateProductUseCase,
} from './products.use-cases.js';

function setup() {
  const repo = new InMemoryProductRepository();
  const del = vi.fn<MediaStorage['delete']>().mockResolvedValue(undefined);
  const media: MediaStorage = { url: (key) => `http://cdn.test/media/${key}`, delete: del };
  return {
    repo,
    del,
    create: new CreateProductUseCase(repo, media),
    update: new UpdateProductUseCase(repo, media),
    remove: new DeleteProductUseCase(repo, media),
    reorder: new ReorderProductsUseCase(repo, media),
    addImage: new AddProductImageUseCase(repo, media),
    removeImage: new RemoveProductImageUseCase(repo, media),
    reorderImages: new ReorderProductImagesUseCase(repo, media),
    published: new ListPublishedProductsUseCase(repo, media),
    catalog: new ListCatalogProductsUseCase(repo, media),
    detail: new GetCatalogProductUseCase(repo, media),
    slugCheck: new CheckProductSlugUseCase(repo, media),
    findPublished: new FindPublishedProductsUseCase(repo, media),
    findReferences: new FindProductReferencesUseCase(repo, media),
  };
}

describe('Productos', () => {
  it('crea con el nombre recortado, al final y sin fotos', async () => {
    const { create } = setup();
    await create.execute({ name: 'Uno', isActive: false });
    const p = await create.execute({ name: '  Freedom Rose ', isActive: false });
    expect(p).toMatchObject({ name: 'Freedom Rose', position: 1, isActive: false, images: [] });
  });

  it('no deja activar un producto sin fotos', async () => {
    const { create, update } = setup();
    await expect(create.execute({ name: 'X', isActive: true })).rejects.toThrow(BusinessRuleError);
    const p = await create.execute({ name: 'X', isActive: false });
    await expect(update.execute(p.id, { name: 'X', isActive: true })).rejects.toThrow(/al menos una foto/);
  });

  it('Best Sellers: solo los activos marcados como best seller, con la principal primero', async () => {
    const { create, update, addImage, published } = setup();
    const oculto = await create.execute({ name: 'Oculto', isActive: false, isBestSeller: true });
    await addImage.execute(oculto.id, 'products/o.png');
    // Activo pero no best seller: está en el catálogo, no en la sección.
    const general = await create.execute({ name: 'General', isActive: false });
    await addImage.execute(general.id, 'products/g.png');
    await update.execute(general.id, { name: 'General', isActive: true });
    const p = await create.execute({ name: 'Freedom', isActive: false });
    expect(p.isBestSeller).toBe(false);
    await addImage.execute(p.id, 'products/a.png');
    await addImage.execute(p.id, 'products/b.png');
    const saved = await update.execute(p.id, { name: 'Freedom', isActive: true, isBestSeller: true });
    expect(saved.isBestSeller).toBe(true);

    expect(await published.execute()).toEqual([
      {
        id: p.id,
        slug: p.slug,
        name: 'Freedom',
        imageUrl: 'http://cdn.test/media/products/a.png',
        images: ['http://cdn.test/media/products/a.png', 'http://cdn.test/media/products/b.png'],
        category: null,
      },
    ]);
  });

  it(`admite hasta ${MAX_PRODUCT_IMAGES} fotos y borra el archivo rechazado`, async () => {
    const { create, addImage, del } = setup();
    const p = await create.execute({ name: 'X', isActive: false });
    for (let i = 0; i < MAX_PRODUCT_IMAGES; i++) await addImage.execute(p.id, `products/${i}.png`);
    await expect(addImage.execute(p.id, 'products/extra.png')).rejects.toThrow(/hasta 8/);
    expect(del).toHaveBeenCalledWith('products/extra.png');
  });

  it('subir a un producto que no existe da 404 y no deja el archivo', async () => {
    const { addImage, del } = setup();
    await expect(addImage.execute('no-existe', 'products/x.png')).rejects.toThrow(NotFoundError);
    expect(del).toHaveBeenCalledWith('products/x.png');
  });

  it('no deja quitar la única foto de un producto activo; si está inactivo, sí', async () => {
    const { create, update, addImage, removeImage, del } = setup();
    const p = await create.execute({ name: 'X', isActive: false });
    const withImage = await addImage.execute(p.id, 'products/a.png');
    await update.execute(p.id, { name: 'X', isActive: true });
    await expect(removeImage.execute(p.id, withImage.images[0].id)).rejects.toThrow(/única foto/);

    await update.execute(p.id, { name: 'X', isActive: false });
    const after = await removeImage.execute(p.id, withImage.images[0].id);
    expect(after.images).toEqual([]);
    expect(del).toHaveBeenCalledWith('products/a.png');
  });

  it('reordena las fotos (la primera pasa a ser la principal) y valida que estén todas', async () => {
    const { create, addImage, reorderImages } = setup();
    const p = await create.execute({ name: 'X', isActive: false });
    await addImage.execute(p.id, 'products/a.png');
    const { images } = await addImage.execute(p.id, 'products/b.png');
    const after = await reorderImages.execute(p.id, [images[1].id, images[0].id]);
    expect(after.images.map((i) => i.url)).toEqual(['http://cdn.test/media/products/b.png', 'http://cdn.test/media/products/a.png']);
    await expect(reorderImages.execute(p.id, [images[0].id])).rejects.toThrow(BusinessRuleError);
  });

  it('reordena productos y borra uno con todas sus fotos', async () => {
    const { create, addImage, reorder, remove, del } = setup();
    const a = await create.execute({ name: 'A', isActive: false });
    const b = await create.execute({ name: 'B', isActive: false });
    expect((await reorder.execute([b.id, a.id])).map((p) => p.name)).toEqual(['B', 'A']);
    await expect(reorder.execute([a.id])).rejects.toThrow(BusinessRuleError);

    await addImage.execute(a.id, 'products/1.png');
    await addImage.execute(a.id, 'products/2.png');
    await remove.execute(a.id);
    expect(del).toHaveBeenCalledWith('products/1.png');
    expect(del).toHaveBeenCalledWith('products/2.png');
    await expect(remove.execute(a.id)).rejects.toThrow(NotFoundError);
  });

  it('asigna, cambia y quita la categoría; la publica con su nombre', async () => {
    const { repo, create, update, addImage, published } = setup();
    repo.categoryNames.set('c1', 'Rosas').set('c2', 'Mix boxes');
    const p = await create.execute({ name: 'Freedom', isActive: false, categoryId: 'c1' });
    expect(p).toMatchObject({ categoryId: 'c1', category: { id: 'c1', name: 'Rosas', isActive: true } });
    await addImage.execute(p.id, 'products/a.png');
    const moved = await update.execute(p.id, { name: 'Freedom', isActive: true, isBestSeller: true, categoryId: 'c2' });
    expect(moved.category).toEqual({ id: 'c2', name: 'Mix boxes', isActive: true });
    expect((await published.execute())[0].category).toBe('Mix boxes');
    // Desactivada: el producto la conserva, pero el sitio no muestra su nombre.
    repo.inactiveCategories.add('c2');
    const kept = await update.execute(p.id, { name: 'Freedom', isActive: true, isBestSeller: true, categoryId: 'c2' });
    expect(kept.category).toEqual({ id: 'c2', name: 'Mix boxes', isActive: false });
    expect((await published.execute())[0].category).toBeNull();
    const none = await update.execute(p.id, { name: 'Freedom', isActive: true, isBestSeller: true, categoryId: null });
    expect(none).toMatchObject({ categoryId: null, category: null });
    expect((await published.execute())[0].category).toBeNull();
  });

  it('sin categoría equivale a null; una categoría inexistente se rechaza', async () => {
    const { create } = setup();
    expect(await create.execute({ name: 'X', isActive: false })).toMatchObject({ categoryId: null, category: null });
    await expect(create.execute({ name: 'Y', isActive: false, categoryId: 'nope' })).rejects.toThrow(/ya no existe/);
  });

  describe('configuración: colores, largos y cajas', () => {
    const ROJO = 'c-rojo';
    const BLANCO = 'c-blanco';
    const L40 = 'l-40';
    const L50 = 'l-50';
    const EB = 'b-eb';
    const HB = 'b-hb';

    function withOptions() {
      const ctx = setup();
      ctx.repo.colors.set(ROJO, { name: 'Rojo', hex: '#FF0000', isActive: true });
      ctx.repo.colors.set(BLANCO, { name: 'Blanco', hex: '#FFFFFF', isActive: true });
      ctx.repo.stemLengths.set(L40, { label: '40 CM', detail: '16 inches', isActive: true });
      ctx.repo.stemLengths.set(L50, { label: '50 CM', detail: null, isActive: true });
      ctx.repo.boxTypes.set(EB, { name: 'EB 90CM', detail: 'Eight box', isActive: true });
      ctx.repo.boxTypes.set(HB, { name: 'HB', detail: null, isActive: true });
      return ctx;
    }

    it('al crear sin opciones quedan vacías; con opciones, en el orden dado', async () => {
      const { create } = withOptions();
      expect(await create.execute({ name: 'Sin nada', isActive: false })).toMatchObject({
        colors: [],
        stemLengths: [],
        boxes: [],
      });
      const p = await create.execute({
        name: 'Freedom',
        isActive: false,
        colorIds: [BLANCO, ROJO],
        stemLengthIds: [L50, L40],
        boxes: [
          { boxTypeId: HB, stemsPerBox: 100 },
          { boxTypeId: EB, stemsPerBox: 50 },
          { boxTypeId: HB, stemsPerBox: 120 },
        ],
      });
      expect(p.colors).toEqual([
        { id: BLANCO, name: 'Blanco', hex: '#FFFFFF', isActive: true },
        { id: ROJO, name: 'Rojo', hex: '#FF0000', isActive: true },
      ]);
      expect(p.stemLengths).toEqual([
        { id: L50, label: '50 CM', detail: null, isActive: true },
        { id: L40, label: '40 CM', detail: '16 inches', isActive: true },
      ]);
      expect(p.boxes).toEqual([
        { boxTypeId: HB, name: 'HB', detail: null, isActive: true, stemsPerBox: 100 },
        { boxTypeId: EB, name: 'EB 90CM', detail: 'Eight box', isActive: true, stemsPerBox: 50 },
        { boxTypeId: HB, name: 'HB', detail: null, isActive: true, stemsPerBox: 120 },
      ]);
    });

    it('al editar, las listas ausentes se conservan y las presentes reemplazan en orden', async () => {
      const { create, update } = withOptions();
      const p = await create.execute({
        name: 'Freedom',
        isActive: false,
        colorIds: [ROJO],
        stemLengthIds: [L40],
        boxes: [{ boxTypeId: EB, stemsPerBox: 50 }],
      });
      // Como la lista del admin: solo nombre, estado, best seller y categoría.
      const kept = await update.execute(p.id, { name: 'Freedom 2', isActive: false, isBestSeller: true });
      expect(kept.colors.map((c) => c.id)).toEqual([ROJO]);
      expect(kept.stemLengths.map((l) => l.id)).toEqual([L40]);
      expect(kept.boxes).toMatchObject([{ boxTypeId: EB, stemsPerBox: 50 }]);

      const replaced = await update.execute(p.id, {
        name: 'Freedom 2',
        isActive: false,
        colorIds: [BLANCO, ROJO],
        boxes: [],
      });
      expect(replaced.colors.map((c) => c.id)).toEqual([BLANCO, ROJO]);
      expect(replaced.stemLengths.map((l) => l.id)).toEqual([L40]);
      expect(replaced.boxes).toEqual([]);
    });

    it('el catálogo del sitio: activos con foto (best seller o no), solo con opciones activas', async () => {
      const { repo, create, update, addImage, catalog } = withOptions();
      const oculto = await create.execute({ name: 'Oculto', isActive: false, colorIds: [ROJO] });
      await addImage.execute(oculto.id, 'products/o.png');
      const p = await create.execute({ name: 'Freedom', isActive: false, colorIds: [ROJO, BLANCO], stemLengthIds: [L40, L50] });
      await addImage.execute(p.id, 'products/f.png');
      await update.execute(p.id, { name: 'Freedom', isActive: true });
      repo.colors.set(BLANCO, { name: 'Blanco', hex: '#FFFFFF', isActive: false });
      expect(await catalog.execute()).toEqual([
        {
          id: p.id,
          slug: 'freedom',
          name: 'Freedom',
          imageUrl: 'http://cdn.test/media/products/f.png',
          isBestSeller: false,
          category: null,
          colors: [{ id: ROJO, name: 'Rojo', hex: '#FF0000' }],
          stemLengths: [
            { id: L40, label: '40 CM', detail: '16 inches' },
            { id: L50, label: '50 CM', detail: null },
          ],
        },
      ]);
    });

    it('una opción desactivada se conserva y se muestra como inactiva', async () => {
      const { repo, create } = withOptions();
      repo.colors.set(ROJO, { name: 'Rojo', hex: '#FF0000', isActive: false });
      const p = await create.execute({ name: 'X', isActive: false, colorIds: [ROJO] });
      expect(p.colors[0].isActive).toBe(false);
    });

    it('rechaza opciones que no existen', async () => {
      const { create, update } = withOptions();
      await expect(create.execute({ name: 'X', isActive: false, colorIds: ['nope'] })).rejects.toThrow(
        /Algún color elegido ya no existe/,
      );
      const p = await create.execute({ name: 'X', isActive: false });
      await expect(update.execute(p.id, { name: 'X', isActive: false, stemLengthIds: ['nope'] })).rejects.toThrow(
        /Algún largo de tallo/,
      );
      await expect(
        update.execute(p.id, { name: 'X', isActive: false, boxes: [{ boxTypeId: 'nope', stemsPerBox: 1 }] }),
      ).rejects.toThrow(/Algún tipo de caja/);
    });

    it('rechaza repetidos y tallos por caja fuera de rango', async () => {
      const { create } = withOptions();
      const base = { name: 'X', isActive: false };
      await expect(create.execute({ ...base, colorIds: [ROJO, ROJO] })).rejects.toThrow(BusinessRuleError);
      await expect(create.execute({ ...base, stemLengthIds: [L40, L40] })).rejects.toThrow(BusinessRuleError);
      await expect(
        create.execute({
          ...base,
          boxes: [
            { boxTypeId: EB, stemsPerBox: 50 },
            { boxTypeId: EB, stemsPerBox: 50 },
          ],
        }),
      ).rejects.toThrow(/repetida/);
      await expect(create.execute({ ...base, boxes: [{ boxTypeId: EB, stemsPerBox: 0 }] })).rejects.toThrow(
        BusinessRuleError,
      );
      await expect(create.execute({ ...base, boxes: [{ boxTypeId: EB, stemsPerBox: 1.5 }] })).rejects.toThrow(
        BusinessRuleError,
      );
    });
  });
  describe('slug, textos y ficha técnica', () => {
    it('slugify: minúsculas, sin tildes, & → and, guiones simples sin extremos', () => {
      expect(slugify('Freedom Rose')).toBe('freedom-rose');
      expect(slugify('  Flowers & Greenery ')).toBe('flowers-and-greenery');
      expect(slugify("Mother's Day Bouquet")).toBe('mother-s-day-bouquet');
      expect(slugify('Rosa Señorita Ácida!!')).toBe('rosa-senorita-acida');
      expect(slugify('--Hola---mundo--')).toBe('hola-mundo');
      expect(slugify('¡¡!!')).toBe('');
      expect(slugify('a'.repeat(130))).toHaveLength(120);
    });

    it('sin slug lo genera del nombre y desempata con -2, -3…', async () => {
      const { create } = setup();
      expect((await create.execute({ name: 'Freedom Rose', isActive: false })).slug).toBe('freedom-rose');
      expect((await create.execute({ name: 'freedom  rose', isActive: false })).slug).toBe('freedom-rose-2');
      expect((await create.execute({ name: 'Freedom-Rose!', isActive: false })).slug).toBe('freedom-rose-3');
      expect((await create.execute({ name: '¡¡!!', isActive: false })).slug).toBe('producto');
    });

    it('al crear sin textos ni ficha quedan null y []', async () => {
      const { create } = setup();
      expect(await create.execute({ name: 'X', isActive: false })).toMatchObject({
        subtitle: null,
        description: null,
        specs: [],
      });
    });

    it('un slug explícito se normaliza; si otro producto lo usa da 409', async () => {
      const { create, update } = setup();
      const a = await create.execute({ name: 'A', isActive: false, slug: '  Freedom-Rose ' });
      expect(a.slug).toBe('freedom-rose');
      await expect(create.execute({ name: 'B', isActive: false, slug: 'freedom-rose' })).rejects.toThrow(ConflictError);
      await expect(create.execute({ name: 'B', isActive: false, slug: 'freedom-rose' })).rejects.toThrow(
        'Ese slug ya lo usa otro producto.',
      );
      const b = await create.execute({ name: 'B', isActive: false });
      await expect(update.execute(b.id, { name: 'B', isActive: false, slug: 'freedom-rose' })).rejects.toThrow(ConflictError);
      // Su propio slug sí puede reenviarse.
      expect((await update.execute(a.id, { name: 'A', isActive: false, slug: 'freedom-rose' })).slug).toBe('freedom-rose');
      await expect(create.execute({ name: 'C', isActive: false, slug: 'no vale' })).rejects.toThrow(BusinessRuleError);
    });

    it('al editar, slug, textos y ficha ausentes se conservan; presentes reemplazan', async () => {
      const { create, update } = setup();
      const p = await create.execute({
        name: 'Freedom Rose',
        isActive: false,
        subtitle: ' Desde Ecuador ',
        description: 'Uno.\r\n\r\nDos.',
        specs: [{ label: ' Type ', value: 'Standard ' }],
      });
      expect(p).toMatchObject({
        subtitle: 'Desde Ecuador',
        description: 'Uno.\n\nDos.',
        specs: [{ label: 'Type', value: 'Standard' }],
      });
      const kept = await update.execute(p.id, { name: 'Otro nombre', isActive: false });
      expect(kept).toMatchObject({
        slug: 'freedom-rose',
        subtitle: 'Desde Ecuador',
        description: 'Uno.\n\nDos.',
        specs: [{ label: 'Type', value: 'Standard' }],
      });
      const changed = await update.execute(p.id, {
        name: 'Otro nombre',
        isActive: false,
        slug: 'otro',
        subtitle: '',
        description: null,
        specs: [],
      });
      expect(changed).toMatchObject({ slug: 'otro', subtitle: null, description: null, specs: [] });
    });

    it('disponibilidad: normaliza, valida formato y excluye al propio producto', async () => {
      const { create, slugCheck } = setup();
      const p = await create.execute({ name: 'Freedom Rose', isActive: false });
      expect(await slugCheck.execute(' Freedom-Rose ')).toEqual({ slug: 'freedom-rose', valid: true, available: false });
      expect(await slugCheck.execute('freedom-rose', p.id)).toEqual({ slug: 'freedom-rose', valid: true, available: true });
      expect(await slugCheck.execute('libre')).toEqual({ slug: 'libre', valid: true, available: true });
      expect(await slugCheck.execute('con espacio')).toEqual({ slug: 'con espacio', valid: false, available: false });
      expect(await slugCheck.execute('doble--guion')).toMatchObject({ valid: false });
      expect(await slugCheck.execute('')).toMatchObject({ valid: false, available: false });
    });

    it('página pública por slug: 404 si no existe, está inactivo o no tiene foto; solo opciones activas', async () => {
      const { repo, create, update, addImage, detail } = setup();
      repo.categoryNames.set('c1', 'Rosas');
      repo.colors.set('rojo', { name: 'Rojo', hex: '#FF0000', isActive: true });
      repo.colors.set('gris', { name: 'Gris', hex: '#888888', isActive: false });
      repo.stemLengths.set('l40', { label: '40 CM', detail: '16 inches', isActive: true });
      repo.stemLengths.set('l90', { label: '90 CM', detail: null, isActive: false });
      repo.boxTypes.set('qb', { name: 'QB', detail: 'Quarter box', isActive: true });
      repo.boxTypes.set('old', { name: 'Vieja', detail: null, isActive: false });

      await expect(detail.execute('no-existe')).rejects.toThrow(NotFoundError);
      const p = await create.execute({
        name: 'Freedom Rose',
        isActive: false,
        categoryId: 'c1',
        subtitle: 'Sub',
        description: 'Desc',
        specs: [{ label: 'Type', value: 'Standard' }, { label: 'Role', value: 'Focal flower' }],
        colorIds: ['gris', 'rojo'],
        stemLengthIds: ['l90', 'l40'],
        boxes: [{ boxTypeId: 'old', stemsPerBox: 10 }, { boxTypeId: 'qb', stemsPerBox: 300 }],
      });
      // Sin foto (e inactivo): no se publica.
      await expect(detail.execute('freedom-rose')).rejects.toThrow(NotFoundError);
      const withImages = await addImage.execute(p.id, 'products/a.png');
      await addImage.execute(p.id, 'products/b.png');
      // Con foto pero inactivo: tampoco.
      await expect(detail.execute('freedom-rose')).rejects.toThrow('El producto no existe o no está publicado');
      await update.execute(p.id, { name: 'Freedom Rose', isActive: true, categoryId: 'c1' });

      const view = await detail.execute('Freedom-Rose');
      expect(view).toEqual({
        id: p.id,
        slug: 'freedom-rose',
        name: 'Freedom Rose',
        subtitle: 'Sub',
        description: 'Desc',
        specs: [{ label: 'Type', value: 'Standard' }, { label: 'Role', value: 'Focal flower' }],
        images: [
          { id: withImages.images[0].id, url: 'http://cdn.test/media/products/a.png' },
          { id: expect.any(String), url: 'http://cdn.test/media/products/b.png' },
        ],
        category: { id: 'c1', name: 'Rosas' },
        colors: [{ id: 'rojo', name: 'Rojo', hex: '#FF0000' }],
        stemLengths: [{ id: 'l40', label: '40 CM', detail: '16 inches' }],
        boxes: [{ boxTypeId: 'qb', name: 'QB', detail: 'Quarter box', stemsPerBox: 300 }],
      });
      repo.inactiveCategories.add('c1');
      await update.execute(p.id, { name: 'Freedom Rose', isActive: true, categoryId: 'c1' });
      expect((await detail.execute('freedom-rose')).category).toBeNull();
      await expect(detail.execute('formato inválido')).rejects.toThrow(NotFoundError);
    });
  });

  it('FindPublished (para cotizaciones): de los ids, solo los activos con foto, con su categoría activa', async () => {
    const { create, update, addImage, findPublished, repo } = setup();
    repo.categoryNames.set('c1', 'Roses');
    repo.categoryNames.set('c2', 'Old');
    repo.inactiveCategories.add('c2');
    const rose = await create.execute({ name: 'Rose', isActive: false, categoryId: 'c1' });
    await addImage.execute(rose.id, 'products/r.png');
    await update.execute(rose.id, { name: 'Rose', isActive: true, categoryId: 'c1' });
    const old = await create.execute({ name: 'Old', isActive: false, categoryId: 'c2' });
    await addImage.execute(old.id, 'products/o.png');
    await update.execute(old.id, { name: 'Old', isActive: true, categoryId: 'c2' });
    const draft = await create.execute({ name: 'Draft', isActive: false });

    const found = await findPublished.execute([rose.id, draft.id, old.id, rose.id, 'no-existe']);
    expect(found).toEqual([
      { id: rose.id, name: 'Rose', slug: 'rose', categoryName: 'Roses' },
      { id: old.id, name: 'Old', slug: 'old', categoryName: null },
    ]);
    expect(await findPublished.execute([])).toEqual([]);
  });

  it('FindReferences (detalle de cotización): ficha actual publicada o no, solo opciones activas', async () => {
    const { create, update, addImage, findReferences, repo } = setup();
    repo.colors.set('rojo', { name: 'Rojo intenso', hex: '#B91C1C', isActive: true });
    repo.colors.set('viejo', { name: 'Viejo', hex: '#000000', isActive: true });
    repo.stemLengths.set('l60', { label: '60 cm', detail: null, isActive: true });
    repo.boxTypes.set('qb', { name: 'QB', detail: 'Quarter box', isActive: true });
    const rose = await create.execute({
      name: 'Rose',
      isActive: false,
      colorIds: ['rojo', 'viejo'],
      stemLengthIds: ['l60'],
      boxes: [{ boxTypeId: 'qb', stemsPerBox: 100 }],
      specs: [{ label: 'Head size', value: '5.5 - 6.0 cm' }],
    });
    const draft = await create.execute({ name: 'Draft', isActive: false });
    await addImage.execute(rose.id, 'products/r.png');
    await update.execute(rose.id, { name: 'Rose', isActive: true });
    repo.colors.get('viejo')!.isActive = false;

    const found = await findReferences.execute([rose.id, draft.id, 'no-existe', rose.id]);
    expect(found).toEqual([
      {
        id: rose.id,
        isPublished: true,
        imageUrl: expect.stringContaining('products/r.png'),
        colors: [{ name: 'Rojo intenso', hex: '#B91C1C' }],
        stemLengths: [{ label: '60 cm', detail: null }],
        boxes: [{ name: 'QB', detail: 'Quarter box', stemsPerBox: 100 }],
        specs: [{ label: 'Head size', value: '5.5 - 6.0 cm' }],
      },
      { id: draft.id, isPublished: false, imageUrl: null, colors: [], stemLengths: [], boxes: [], specs: [] },
    ]);
    expect(await findReferences.execute([])).toEqual([]);
  });
});

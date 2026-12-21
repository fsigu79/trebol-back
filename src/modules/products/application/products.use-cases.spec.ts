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

describe('Products', () => {
  it('creates with the trimmed name, at the end and without photos', async () => {
    const { create } = setup();
    await create.execute({ name: 'One', isActive: false });
    const p = await create.execute({ name: '  Freedom Rose ', isActive: false });
    expect(p).toMatchObject({ name: 'Freedom Rose', position: 1, isActive: false, images: [] });
  });

  it('does not allow activating a product without photos', async () => {
    const { create, update } = setup();
    await expect(create.execute({ name: 'X', isActive: true })).rejects.toThrow(BusinessRuleError);
    const p = await create.execute({ name: 'X', isActive: false });
    await expect(update.execute(p.id, { name: 'X', isActive: true })).rejects.toThrow(/at least one photo/);
  });

  it('Best Sellers: only active ones marked as best seller, with the main photo first', async () => {
    const { create, update, addImage, published } = setup();
    const hidden = await create.execute({ name: 'Hidden', isActive: false, isBestSeller: true });
    await addImage.execute(hidden.id, 'products/o.png');
    // Active but not a best seller: it's in the catalog, not in the section.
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

  it(`allows up to ${MAX_PRODUCT_IMAGES} photos and deletes the rejected file`, async () => {
    const { create, addImage, del } = setup();
    const p = await create.execute({ name: 'X', isActive: false });
    for (let i = 0; i < MAX_PRODUCT_IMAGES; i++) await addImage.execute(p.id, `products/${i}.png`);
    await expect(addImage.execute(p.id, 'products/extra.png')).rejects.toThrow(/up to 8/);
    expect(del).toHaveBeenCalledWith('products/extra.png');
  });

  it('uploading to a product that does not exist returns 404 and does not keep the file', async () => {
    const { addImage, del } = setup();
    await expect(addImage.execute('missing', 'products/x.png')).rejects.toThrow(NotFoundError);
    expect(del).toHaveBeenCalledWith('products/x.png');
  });

  it('does not allow removing the only photo of an active product; if inactive, it does', async () => {
    const { create, update, addImage, removeImage, del } = setup();
    const p = await create.execute({ name: 'X', isActive: false });
    const withImage = await addImage.execute(p.id, 'products/a.png');
    await update.execute(p.id, { name: 'X', isActive: true });
    await expect(removeImage.execute(p.id, withImage.images[0].id)).rejects.toThrow(/only photo/);

    await update.execute(p.id, { name: 'X', isActive: false });
    const after = await removeImage.execute(p.id, withImage.images[0].id);
    expect(after.images).toEqual([]);
    expect(del).toHaveBeenCalledWith('products/a.png');
  });

  it('reorders the photos (the first becomes the main one) and checks they are all there', async () => {
    const { create, addImage, reorderImages } = setup();
    const p = await create.execute({ name: 'X', isActive: false });
    await addImage.execute(p.id, 'products/a.png');
    const { images } = await addImage.execute(p.id, 'products/b.png');
    const after = await reorderImages.execute(p.id, [images[1].id, images[0].id]);
    expect(after.images.map((i) => i.url)).toEqual(['http://cdn.test/media/products/b.png', 'http://cdn.test/media/products/a.png']);
    await expect(reorderImages.execute(p.id, [images[0].id])).rejects.toThrow(BusinessRuleError);
  });

  it('reorders products and deletes one with all its photos', async () => {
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

  it('assigns, changes and removes the category; publishes it with its name', async () => {
    const { repo, create, update, addImage, published } = setup();
    repo.categoryNames.set('c1', 'Roses').set('c2', 'Mix boxes');
    const p = await create.execute({ name: 'Freedom', isActive: false, categoryId: 'c1' });
    expect(p).toMatchObject({ categoryId: 'c1', category: { id: 'c1', name: 'Roses', isActive: true } });
    await addImage.execute(p.id, 'products/a.png');
    const moved = await update.execute(p.id, { name: 'Freedom', isActive: true, isBestSeller: true, categoryId: 'c2' });
    expect(moved.category).toEqual({ id: 'c2', name: 'Mix boxes', isActive: true });
    expect((await published.execute())[0].category).toBe('Mix boxes');
    // Inactive: the product keeps it, but the site doesn't show its name.
    repo.inactiveCategories.add('c2');
    const kept = await update.execute(p.id, { name: 'Freedom', isActive: true, isBestSeller: true, categoryId: 'c2' });
    expect(kept.category).toEqual({ id: 'c2', name: 'Mix boxes', isActive: false });
    expect((await published.execute())[0].category).toBeNull();
    const none = await update.execute(p.id, { name: 'Freedom', isActive: true, isBestSeller: true, categoryId: null });
    expect(none).toMatchObject({ categoryId: null, category: null });
    expect((await published.execute())[0].category).toBeNull();
  });

  it('no category means null; a nonexistent category is rejected', async () => {
    const { create } = setup();
    expect(await create.execute({ name: 'X', isActive: false })).toMatchObject({ categoryId: null, category: null });
    await expect(create.execute({ name: 'Y', isActive: false, categoryId: 'nope' })).rejects.toThrow(/no longer exists/);
  });

  describe('configuration: colors, stem lengths and boxes', () => {
    const RED = 'c-red';
    const WHITE = 'c-white';
    const L40 = 'l-40';
    const L50 = 'l-50';
    const EB = 'b-eb';
    const HB = 'b-hb';

    function withOptions() {
      const ctx = setup();
      ctx.repo.colors.set(RED, { name: 'Red', hex: '#FF0000', isActive: true });
      ctx.repo.colors.set(WHITE, { name: 'White', hex: '#FFFFFF', isActive: true });
      ctx.repo.stemLengths.set(L40, { label: '40 CM', detail: '16 inches', isActive: true });
      ctx.repo.stemLengths.set(L50, { label: '50 CM', detail: null, isActive: true });
      ctx.repo.boxTypes.set(EB, { name: 'EB 90CM', detail: 'Eight box', isActive: true });
      ctx.repo.boxTypes.set(HB, { name: 'HB', detail: null, isActive: true });
      return ctx;
    }

    it('creating without options leaves them empty; with options, in the given order', async () => {
      const { create } = withOptions();
      expect(await create.execute({ name: 'Nothing', isActive: false })).toMatchObject({
        colors: [],
        stemLengths: [],
        boxes: [],
      });
      const p = await create.execute({
        name: 'Freedom',
        isActive: false,
        colorIds: [WHITE, RED],
        stemLengthIds: [L50, L40],
        boxes: [
          { boxTypeId: HB, stemsPerBox: 100 },
          { boxTypeId: EB, stemsPerBox: 50 },
          { boxTypeId: HB, stemsPerBox: 120 },
        ],
      });
      expect(p.colors).toEqual([
        { id: WHITE, name: 'White', hex: '#FFFFFF', isActive: true },
        { id: RED, name: 'Red', hex: '#FF0000', isActive: true },
      ]);
      expect(p.stemLengths).toEqual([
        { id: L50, label: '50 CM', detail: null, isActive: true },
        { id: L40, label: '40 CM', detail: '16 inches', isActive: true },
      ]);
      expect(p.boxes).toEqual([
        { boxTypeId: HB, name: 'HB', detail: null, isActive: true, stemsPerBox: 100, stemsPerBunch: null },
        { boxTypeId: EB, name: 'EB 90CM', detail: 'Eight box', isActive: true, stemsPerBox: 50, stemsPerBunch: null },
        { boxTypeId: HB, name: 'HB', detail: null, isActive: true, stemsPerBox: 120, stemsPerBunch: null },
      ]);
    });

    it('on edit, missing lists are kept and present ones replace in order', async () => {
      const { create, update } = withOptions();
      const p = await create.execute({
        name: 'Freedom',
        isActive: false,
        colorIds: [RED],
        stemLengthIds: [L40],
        boxes: [{ boxTypeId: EB, stemsPerBox: 50 }],
      });
      // Like the admin list: only name, status, best seller and category.
      const kept = await update.execute(p.id, { name: 'Freedom 2', isActive: false, isBestSeller: true });
      expect(kept.colors.map((c) => c.id)).toEqual([RED]);
      expect(kept.stemLengths.map((l) => l.id)).toEqual([L40]);
      expect(kept.boxes).toMatchObject([{ boxTypeId: EB, stemsPerBox: 50 }]);

      const replaced = await update.execute(p.id, {
        name: 'Freedom 2',
        isActive: false,
        colorIds: [WHITE, RED],
        boxes: [],
      });
      expect(replaced.colors.map((c) => c.id)).toEqual([WHITE, RED]);
      expect(replaced.stemLengths.map((l) => l.id)).toEqual([L40]);
      expect(replaced.boxes).toEqual([]);
    });

    it('site catalog: active with a photo (best seller or not), only with active options', async () => {
      const { repo, create, update, addImage, catalog } = withOptions();
      const hidden = await create.execute({ name: 'Hidden', isActive: false, colorIds: [RED] });
      await addImage.execute(hidden.id, 'products/o.png');
      const p = await create.execute({ name: 'Freedom', isActive: false, colorIds: [RED, WHITE], stemLengthIds: [L40, L50] });
      await addImage.execute(p.id, 'products/f.png');
      await update.execute(p.id, { name: 'Freedom', isActive: true });
      repo.colors.set(WHITE, { name: 'White', hex: '#FFFFFF', isActive: false });
      expect(await catalog.execute()).toEqual([
        {
          id: p.id,
          slug: 'freedom',
          name: 'Freedom',
          imageUrl: 'http://cdn.test/media/products/f.png',
          isBestSeller: false,
          category: null,
          colors: [{ id: RED, name: 'Red', hex: '#FF0000' }],
          stemLengths: [
            { id: L40, label: '40 CM', detail: '16 inches' },
            { id: L50, label: '50 CM', detail: null },
          ],
        },
      ]);
    });

    it('an inactive option is kept and shown as inactive', async () => {
      const { repo, create } = withOptions();
      repo.colors.set(RED, { name: 'Red', hex: '#FF0000', isActive: false });
      const p = await create.execute({ name: 'X', isActive: false, colorIds: [RED] });
      expect(p.colors[0].isActive).toBe(false);
    });

    it('rejects options that do not exist', async () => {
      const { create, update } = withOptions();
      await expect(create.execute({ name: 'X', isActive: false, colorIds: ['nope'] })).rejects.toThrow(
        /A selected color no longer exists/,
      );
      const p = await create.execute({ name: 'X', isActive: false });
      await expect(update.execute(p.id, { name: 'X', isActive: false, stemLengthIds: ['nope'] })).rejects.toThrow(
        /A selected stem length/,
      );
      await expect(
        update.execute(p.id, { name: 'X', isActive: false, boxes: [{ boxTypeId: 'nope', stemsPerBox: 1 }] }),
      ).rejects.toThrow(/A selected box type/);
    });

    it('rejects duplicates and stems per box out of range', async () => {
      const { create } = withOptions();
      const base = { name: 'X', isActive: false };
      await expect(create.execute({ ...base, colorIds: [RED, RED] })).rejects.toThrow(BusinessRuleError);
      await expect(create.execute({ ...base, stemLengthIds: [L40, L40] })).rejects.toThrow(BusinessRuleError);
      await expect(
        create.execute({
          ...base,
          boxes: [
            { boxTypeId: EB, stemsPerBox: 50 },
            { boxTypeId: EB, stemsPerBox: 50 },
          ],
        }),
      ).rejects.toThrow(/more than once/);
      await expect(create.execute({ ...base, boxes: [{ boxTypeId: EB, stemsPerBox: 0 }] })).rejects.toThrow(
        BusinessRuleError,
      );
      await expect(create.execute({ ...base, boxes: [{ boxTypeId: EB, stemsPerBox: 1.5 }] })).rejects.toThrow(
        BusinessRuleError,
      );
    });

    it('stems per bunch: optional, and it must divide the stems per box exactly', async () => {
      const { create } = withOptions();
      const base = { name: 'Carnations', isActive: false };
      const p = await create.execute({
        ...base,
        boxes: [
          { boxTypeId: EB, stemsPerBox: 350, stemsPerBunch: 25 },
          { boxTypeId: HB, stemsPerBox: 100 },
        ],
      });
      expect(p.boxes.map((b) => [b.stemsPerBox, b.stemsPerBunch])).toEqual([
        [350, 25],
        [100, null],
      ]);
      await expect(
        create.execute({ ...base, boxes: [{ boxTypeId: EB, stemsPerBox: 350, stemsPerBunch: 30 }] }),
      ).rejects.toThrow(/divides the stems per box/);
      await expect(
        create.execute({ ...base, boxes: [{ boxTypeId: EB, stemsPerBox: 350, stemsPerBunch: 0 }] }),
      ).rejects.toThrow(BusinessRuleError);
    });
  });
  describe('slug, texts and specifications', () => {
    it('slugify: lowercase, no accents, & → and, single hyphens with none at the ends', () => {
      expect(slugify('Freedom Rose')).toBe('freedom-rose');
      expect(slugify('  Flowers & Greenery ')).toBe('flowers-and-greenery');
      expect(slugify("Mother's Day Bouquet")).toBe('mother-s-day-bouquet');
      expect(slugify('Rosa Señorita Ácida!!')).toBe('rosa-senorita-acida');
      expect(slugify('--Hello---world--')).toBe('hello-world');
      expect(slugify('¡¡!!')).toBe('');
      expect(slugify('a'.repeat(130))).toHaveLength(120);
    });

    it('without a slug it generates one from the name and breaks ties with -2, -3…', async () => {
      const { create } = setup();
      expect((await create.execute({ name: 'Freedom Rose', isActive: false })).slug).toBe('freedom-rose');
      expect((await create.execute({ name: 'freedom  rose', isActive: false })).slug).toBe('freedom-rose-2');
      expect((await create.execute({ name: 'Freedom-Rose!', isActive: false })).slug).toBe('freedom-rose-3');
      expect((await create.execute({ name: '¡¡!!', isActive: false })).slug).toBe('product');
    });

    it('creating without texts or specifications leaves null and []', async () => {
      const { create } = setup();
      expect(await create.execute({ name: 'X', isActive: false })).toMatchObject({
        subtitle: null,
        description: null,
        longDescription: null,
        specs: [],
      });
    });

    it('the long description allows more text than the short one, keeps paragraphs and has its own limit', async () => {
      const { create } = setup();
      const long = 'A'.repeat(2500);
      expect((await create.execute({ name: 'X', isActive: false, longDescription: ` ${long} ` })).longDescription).toBe(long);
      await expect(create.execute({ name: 'Y', isActive: false, description: long })).rejects.toThrow(BusinessRuleError);
      await expect(
        create.execute({ name: 'Z', isActive: false, longDescription: 'A'.repeat(6001) }),
      ).rejects.toThrow('The long description allows up to 6000 characters');
    });

    it('an explicit slug is normalized; if another product uses it, 409', async () => {
      const { create, update } = setup();
      const a = await create.execute({ name: 'A', isActive: false, slug: '  Freedom-Rose ' });
      expect(a.slug).toBe('freedom-rose');
      await expect(create.execute({ name: 'B', isActive: false, slug: 'freedom-rose' })).rejects.toThrow(ConflictError);
      await expect(create.execute({ name: 'B', isActive: false, slug: 'freedom-rose' })).rejects.toThrow(
        'That slug is already used by another product.',
      );
      const b = await create.execute({ name: 'B', isActive: false });
      await expect(update.execute(b.id, { name: 'B', isActive: false, slug: 'freedom-rose' })).rejects.toThrow(ConflictError);
      // Its own slug can be sent again.
      expect((await update.execute(a.id, { name: 'A', isActive: false, slug: 'freedom-rose' })).slug).toBe('freedom-rose');
      await expect(create.execute({ name: 'C', isActive: false, slug: 'not valid' })).rejects.toThrow(BusinessRuleError);
    });

    it('on edit, missing slug, texts and specifications are kept; present ones replace', async () => {
      const { create, update } = setup();
      const p = await create.execute({
        name: 'Freedom Rose',
        isActive: false,
        subtitle: ' From Ecuador ',
        description: 'One.\r\n\r\nTwo.',
        longDescription: 'Long one.\r\n\r\nLong two.',
        specs: [{ label: ' Type ', value: 'Standard ' }],
      });
      expect(p).toMatchObject({
        subtitle: 'From Ecuador',
        description: 'One.\n\nTwo.',
        longDescription: 'Long one.\n\nLong two.',
        specs: [{ label: 'Type', value: 'Standard' }],
      });
      const kept = await update.execute(p.id, { name: 'Another name', isActive: false });
      expect(kept).toMatchObject({
        slug: 'freedom-rose',
        subtitle: 'From Ecuador',
        description: 'One.\n\nTwo.',
        longDescription: 'Long one.\n\nLong two.',
        specs: [{ label: 'Type', value: 'Standard' }],
      });
      const changed = await update.execute(p.id, {
        name: 'Another name',
        isActive: false,
        slug: 'other',
        subtitle: '',
        description: null,
        longDescription: '',
        specs: [],
      });
      expect(changed).toMatchObject({ slug: 'other', subtitle: null, description: null, longDescription: null, specs: [] });
    });

    it('availability: normalizes, validates the format and excludes the product itself', async () => {
      const { create, slugCheck } = setup();
      const p = await create.execute({ name: 'Freedom Rose', isActive: false });
      expect(await slugCheck.execute(' Freedom-Rose ')).toEqual({ slug: 'freedom-rose', valid: true, available: false });
      expect(await slugCheck.execute('freedom-rose', p.id)).toEqual({ slug: 'freedom-rose', valid: true, available: true });
      expect(await slugCheck.execute('free')).toEqual({ slug: 'free', valid: true, available: true });
      expect(await slugCheck.execute('with space')).toEqual({ slug: 'with space', valid: false, available: false });
      expect(await slugCheck.execute('double--hyphen')).toMatchObject({ valid: false });
      expect(await slugCheck.execute('')).toMatchObject({ valid: false, available: false });
    });

    it('public page by slug: 404 if missing, inactive or without a photo; only active options', async () => {
      const { repo, create, update, addImage, detail } = setup();
      repo.categoryNames.set('c1', 'Roses');
      repo.colors.set('red', { name: 'Red', hex: '#FF0000', isActive: true });
      repo.colors.set('gray', { name: 'Gray', hex: '#888888', isActive: false });
      repo.stemLengths.set('l40', { label: '40 CM', detail: '16 inches', isActive: true });
      repo.stemLengths.set('l90', { label: '90 CM', detail: null, isActive: false });
      repo.boxTypes.set('qb', { name: 'QB', detail: 'Quarter box', isActive: true });
      repo.boxTypes.set('old', { name: 'Old', detail: null, isActive: false });

      await expect(detail.execute('missing')).rejects.toThrow(NotFoundError);
      const p = await create.execute({
        name: 'Freedom Rose',
        isActive: false,
        categoryId: 'c1',
        subtitle: 'Sub',
        description: 'Desc',
        longDescription: 'Long desc',
        specs: [{ label: 'Type', value: 'Standard' }, { label: 'Role', value: 'Focal flower' }],
        colorIds: ['gray', 'red'],
        stemLengthIds: ['l90', 'l40'],
        boxes: [{ boxTypeId: 'old', stemsPerBox: 10 }, { boxTypeId: 'qb', stemsPerBox: 300, stemsPerBunch: 25 }],
      });
      // Without a photo (and inactive): not published.
      await expect(detail.execute('freedom-rose')).rejects.toThrow(NotFoundError);
      const withImages = await addImage.execute(p.id, 'products/a.png');
      await addImage.execute(p.id, 'products/b.png');
      // With a photo but inactive: not either.
      await expect(detail.execute('freedom-rose')).rejects.toThrow('The product does not exist or is not published');
      await update.execute(p.id, { name: 'Freedom Rose', isActive: true, categoryId: 'c1' });

      const view = await detail.execute('Freedom-Rose');
      expect(view).toEqual({
        id: p.id,
        slug: 'freedom-rose',
        name: 'Freedom Rose',
        subtitle: 'Sub',
        description: 'Desc',
        longDescription: 'Long desc',
        specs: [{ label: 'Type', value: 'Standard' }, { label: 'Role', value: 'Focal flower' }],
        images: [
          { id: withImages.images[0].id, url: 'http://cdn.test/media/products/a.png' },
          { id: expect.any(String), url: 'http://cdn.test/media/products/b.png' },
        ],
        category: { id: 'c1', name: 'Roses' },
        colors: [{ id: 'red', name: 'Red', hex: '#FF0000' }],
        stemLengths: [{ id: 'l40', label: '40 CM', detail: '16 inches' }],
        boxes: [{ boxTypeId: 'qb', name: 'QB', detail: 'Quarter box', stemsPerBox: 300, stemsPerBunch: 25 }],
      });
      repo.inactiveCategories.add('c1');
      await update.execute(p.id, { name: 'Freedom Rose', isActive: true, categoryId: 'c1' });
      expect((await detail.execute('freedom-rose')).category).toBeNull();
      await expect(detail.execute('invalid format')).rejects.toThrow(NotFoundError);
    });
  });

  it('FindPublished (for quotes): of the ids, only active ones with a photo, with their active category', async () => {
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

    const found = await findPublished.execute([rose.id, draft.id, old.id, rose.id, 'missing']);
    expect(found).toEqual([
      { id: rose.id, name: 'Rose', slug: 'rose', categoryName: 'Roses' },
      { id: old.id, name: 'Old', slug: 'old', categoryName: null },
    ]);
    expect(await findPublished.execute([])).toEqual([]);
  });

  it('FindReferences (quote detail): current details, published or not, only active options', async () => {
    const { create, update, addImage, findReferences, repo } = setup();
    repo.colors.set('red', { name: 'Deep red', hex: '#B91C1C', isActive: true });
    repo.colors.set('old', { name: 'Old', hex: '#000000', isActive: true });
    repo.stemLengths.set('l60', { label: '60 cm', detail: null, isActive: true });
    repo.boxTypes.set('qb', { name: 'QB', detail: 'Quarter box', isActive: true });
    const rose = await create.execute({
      name: 'Rose',
      isActive: false,
      colorIds: ['red', 'old'],
      stemLengthIds: ['l60'],
      boxes: [{ boxTypeId: 'qb', stemsPerBox: 100 }],
      specs: [{ label: 'Head size', value: '5.5 - 6.0 cm' }],
    });
    const draft = await create.execute({ name: 'Draft', isActive: false });
    await addImage.execute(rose.id, 'products/r.png');
    await update.execute(rose.id, { name: 'Rose', isActive: true });
    repo.colors.get('old')!.isActive = false;

    const found = await findReferences.execute([rose.id, draft.id, 'missing', rose.id]);
    expect(found).toEqual([
      {
        id: rose.id,
        isPublished: true,
        imageUrl: expect.stringContaining('products/r.png'),
        colors: [{ name: 'Deep red', hex: '#B91C1C' }],
        stemLengths: [{ label: '60 cm', detail: null }],
        boxes: [{ name: 'QB', detail: 'Quarter box', stemsPerBox: 100 }],
        specs: [{ label: 'Head size', value: '5.5 - 6.0 cm' }],
      },
      { id: draft.id, isPublished: false, imageUrl: null, colors: [], stemLengths: [], boxes: [], specs: [] },
    ]);
    expect(await findReferences.execute([])).toEqual([]);
  });
});

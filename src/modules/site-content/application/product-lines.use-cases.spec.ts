import { describe, expect, it, vi } from 'vitest';
import type { MediaStorage } from '../../../shared/application/ports/media-storage.port.js';
import {
  BusinessRuleError,
  NotFoundError,
} from '../../../shared/domain/domain.error.js';
import {
  DEFAULT_PRODUCT_LINES_HEADER,
  MAX_PRODUCT_LINES,
  type ProductLineContent,
} from '../domain/product-line.js';
import {
  InMemoryProductLineRepository,
  InMemoryProductLinesHeaderRepository,
} from '../testing/in-memory-product-line.repository.js';
import {
  CreateProductLineUseCase,
  DeleteProductLineUseCase,
  GetPublishedProductLinesUseCase,
  ReorderProductLinesUseCase,
  SetProductLineImageUseCase,
  UpdateProductLineUseCase,
  UpdateProductLinesHeaderUseCase,
} from './product-lines.use-cases.js';

const line = (name: string, isActive = true): ProductLineContent => ({
  name: ` ${name} `,
  href: '#product-lines',
  linkLabel: 'View products',
  isActive,
});

function setup() {
  const repo = new InMemoryProductLineRepository();
  const headers = new InMemoryProductLinesHeaderRepository();
  const del = vi.fn<MediaStorage['delete']>().mockResolvedValue(undefined);
  const media: MediaStorage = { url: (key) => `http://cdn.test/media/${key}`, delete: del };
  return {
    repo,
    del,
    create: new CreateProductLineUseCase(repo, media),
    update: new UpdateProductLineUseCase(repo, media),
    remove: new DeleteProductLineUseCase(repo, media),
    setImage: new SetProductLineImageUseCase(repo, media),
    reorder: new ReorderProductLinesUseCase(repo, media),
    published: new GetPublishedProductLinesUseCase(repo, media, headers),
    saveHeader: new UpdateProductLinesHeaderUseCase(headers),
  };
}

describe('Product lines', () => {
  it('the public view brings the default title and only the active lines, in order', async () => {
    const { create, published } = setup();
    await create.execute(line('Fresh-Cut Roses'));
    await create.execute(line('Hidden', false));
    await create.execute(line('Bouquets'));

    const section = await published.execute();
    expect(section.title).toBe(DEFAULT_PRODUCT_LINES_HEADER.title);
    expect(section.lines.map((l) => l.name)).toEqual(['Fresh-Cut Roses', 'Bouquets']);
    expect(section.lines[0]).not.toHaveProperty('imageKey');
  });

  it('the title and description can be edited (and are validated)', async () => {
    const { saveHeader, published } = setup();
    await saveHeader.execute({ title: ' Our lines ', text: 'Everything for your box.' });
    expect((await published.execute()).title).toBe('Our lines');
    await expect(saveHeader.execute({ title: ' ', text: 'x' })).rejects.toThrow(BusinessRuleError);
  });

  it(`allows no more than ${MAX_PRODUCT_LINES} lines (the grid has ${MAX_PRODUCT_LINES} slots)`, async () => {
    const { create } = setup();
    for (let i = 0; i < MAX_PRODUCT_LINES; i++) await create.execute(line(`L${i}`));
    await expect(create.execute(line('One more'))).rejects.toThrow(BusinessRuleError);
  });

  it('validates name and link', async () => {
    const { create } = setup();
    await expect(create.execute({ ...line('X'), href: 'javascript:alert(1)' })).rejects.toThrow(/Link/);
    await expect(create.execute({ ...line('X'), name: '  ' })).rejects.toThrow(/Name/);
  });

  it('editing keeps image and position', async () => {
    const { create, setImage, update } = setup();
    await create.execute(line('A'));
    const { id } = await create.execute(line('B'));
    await setImage.execute(id, 'site/home/product-lines/b.jpg');
    const edited = await update.execute(id, { ...line('B edited'), href: '/catalog/bouquets' });
    expect(edited).toMatchObject({
      name: 'B edited',
      href: '/catalog/bouquets',
      position: 1,
      imageUrl: 'http://cdn.test/media/site/home/product-lines/b.jpg',
    });
  });

  it('changing the image deletes the previous one; deleting the line deletes its image', async () => {
    const { create, setImage, remove, del } = setup();
    const { id } = await create.execute(line('A'));
    await setImage.execute(id, 'site/home/product-lines/1.jpg');
    await setImage.execute(id, 'site/home/product-lines/2.jpg');
    expect(del).toHaveBeenCalledWith('site/home/product-lines/1.jpg');
    await remove.execute(id);
    expect(del).toHaveBeenCalledWith('site/home/product-lines/2.jpg');
    await expect(remove.execute(id)).rejects.toThrow(NotFoundError);
  });

  it('reorders with every id', async () => {
    const { create, reorder } = setup();
    const a = await create.execute(line('A'));
    const b = await create.execute(line('B'));
    expect((await reorder.execute([b.id, a.id])).map((l) => l.name)).toEqual(['B', 'A']);
    await expect(reorder.execute([a.id])).rejects.toThrow(BusinessRuleError);
  });
});

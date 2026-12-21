import { describe, expect, it, vi } from 'vitest';
import type { MediaStorage } from '../../../shared/application/ports/media-storage.port.js';
import { BusinessRuleError } from '../../../shared/domain/domain.error.js';
import { InMemoryCatalogPageRepository } from '../testing/in-memory-catalog-page.repository.js';
import {
  GetCatalogPageUseCase,
  RemoveCatalogBannerUseCase,
  SetCatalogBannerUseCase,
  UpdateCatalogPageUseCase,
} from './catalog-page.use-cases.js';

function setup() {
  const repo = new InMemoryCatalogPageRepository();
  const del = vi.fn<MediaStorage['delete']>().mockResolvedValue(undefined);
  const media: MediaStorage = {
    url: (key) => `http://cdn.test/media/${key}`,
    delete: del,
  };
  return {
    repo,
    del,
    get: new GetCatalogPageUseCase(repo, media),
    update: new UpdateCatalogPageUseCase(repo, media),
    setBanner: new SetCatalogBannerUseCase(repo, media),
    removeBanner: new RemoveCatalogBannerUseCase(repo, media),
  };
}

describe('Catalog page', () => {
  it('unedited, returns what the site shows today, without a custom banner', async () => {
    const view = await setup().get.execute();
    expect(view.banner.title).toBe('All Products');
    expect(view.banner.subtitle).toContain('build your quote list');
    expect(view.bannerImageUrl).toBeNull();
    expect(view.updatedAt).toBeNull();
  });

  it('saves trimmed texts and keeps the banner image', async () => {
    const { update, setBanner } = setup();
    await setBanner.execute('site/catalog/b.jpg');
    const view = await update.execute({
      banner: { title: '  Our Flowers ', subtitle: ' Farm-direct. ' },
    });
    expect(view.banner).toEqual({
      title: 'Our Flowers',
      subtitle: 'Farm-direct.',
    });
    expect(view.bannerImageUrl).toBe(
      'http://cdn.test/media/site/catalog/b.jpg',
    );
    expect(view.updatedAt).toBeInstanceOf(Date);
  });

  it('requires a title', async () => {
    await expect(
      setup().update.execute({ banner: { title: '  ', subtitle: 'x' } }),
    ).rejects.toThrow(BusinessRuleError);
  });

  it('replaces the banner deleting the old file, and removes it', async () => {
    const { setBanner, removeBanner, del } = setup();
    await setBanner.execute('site/catalog/a.jpg');
    const view = await setBanner.execute('site/catalog/b.jpg');
    expect(view.bannerImageUrl).toBe(
      'http://cdn.test/media/site/catalog/b.jpg',
    );
    expect(del).toHaveBeenCalledWith('site/catalog/a.jpg');
    const removed = await removeBanner.execute();
    expect(removed.bannerImageUrl).toBeNull();
    expect(del).toHaveBeenCalledWith('site/catalog/b.jpg');
  });

  it('if saving the banner fails, the uploaded file is deleted', async () => {
    const { repo, setBanner, del } = setup();
    vi.spyOn(repo, 'save').mockRejectedValueOnce(new Error('db down'));
    await expect(setBanner.execute('site/catalog/x.jpg')).rejects.toThrow(
      'db down',
    );
    expect(del).toHaveBeenCalledWith('site/catalog/x.jpg');
  });
});

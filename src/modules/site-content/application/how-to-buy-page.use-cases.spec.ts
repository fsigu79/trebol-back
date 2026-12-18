import { describe, expect, it, vi } from 'vitest';
import type { MediaStorage } from '../../../shared/application/ports/media-storage.port.js';
import { BusinessRuleError } from '../../../shared/domain/domain.error.js';
import {
  DEFAULT_HOW_TO_BUY_PAGE,
  type HowToBuyPageContent,
  type HowToBuyStepIcon,
} from '../domain/how-to-buy-page.js';
import { InMemoryHowToBuyPageRepository } from '../testing/in-memory-how-to-buy-page.repository.js';
import {
  GetHowToBuyPageUseCase,
  RemoveHowToBuyBannerUseCase,
  SetHowToBuyBannerUseCase,
  UpdateHowToBuyPageUseCase,
} from './how-to-buy-page.use-cases.js';

function content(): HowToBuyPageContent {
  const { bannerImage: _b, updatedAt: _u, ...page } = structuredClone(DEFAULT_HOW_TO_BUY_PAGE);
  return page;
}

function setup() {
  const repo = new InMemoryHowToBuyPageRepository();
  const del = vi.fn<MediaStorage['delete']>().mockResolvedValue(undefined);
  const media: MediaStorage = { url: (key) => `http://cdn.test/media/${key}`, delete: del };
  return {
    repo,
    del,
    get: new GetHowToBuyPageUseCase(repo, media),
    update: new UpdateHowToBuyPageUseCase(repo, media),
    setBanner: new SetHowToBuyBannerUseCase(repo, media),
    removeBanner: new RemoveHowToBuyBannerUseCase(repo, media),
  };
}

describe('How to Buy page', () => {
  it('unedited, returns what the site shows today, without a custom banner', async () => {
    const view = await setup().get.execute();
    expect(view.banner.title).toBe('How to Buy');
    expect(view.paths.map((p) => p.steps.length)).toEqual([3, 4]);
    expect(view.freight.faqLabel).toBe('FAQ');
    expect(view.bannerImageUrl).toBeNull();
    expect(view.updatedAt).toBeNull();
  });

  it('saves trimmed texts and keeps the banner image', async () => {
    const { update, setBanner } = setup();
    await setBanner.execute('site/how-to-buy/b.jpg');
    const input = content();
    input.banner.title = '  Buy E2E ';
    input.paths[1].steps = [{ icon: 'truck', title: ' Ship ', text: ' By sea. ' }];
    const view = await update.execute(input);
    expect(view.banner.title).toBe('Buy E2E');
    expect(view.paths[1].steps).toEqual([{ icon: 'truck', title: 'Ship', text: 'By sea.' }]);
    expect(view.bannerImageUrl).toBe('http://cdn.test/media/site/how-to-buy/b.jpg');
  });

  it('rejects bad counts, empty steps and unknown icons', async () => {
    const { update } = setup();
    const bad = (patch: (c: HowToBuyPageContent) => void) => {
      const c = content();
      patch(c);
      return update.execute(c);
    };
    await expect(bad((c) => (c.paths = c.paths.slice(1)))).rejects.toThrow(/exactly 2 paths/);
    await expect(bad((c) => (c.paths[0].steps = []))).rejects.toThrow(BusinessRuleError);
    await expect(bad((c) => (c.paths[0].steps[1].text = '  '))).rejects.toThrow(/Step 2 of path 1/);
    await expect(bad((c) => (c.paths[1].steps[0].icon = 'rocket' as HowToBuyStepIcon))).rejects.toThrow(/icon/);
    await expect(bad((c) => (c.freight.faqLabel = ''))).rejects.toThrow(/FAQ/);
  });

  it('replaces the banner deleting the old file, and removes it', async () => {
    const { setBanner, removeBanner, del } = setup();
    await setBanner.execute('site/how-to-buy/a.jpg');
    const view = await setBanner.execute('site/how-to-buy/b.jpg');
    expect(view.bannerImageUrl).toBe('http://cdn.test/media/site/how-to-buy/b.jpg');
    expect(del).toHaveBeenCalledWith('site/how-to-buy/a.jpg');
    const removed = await removeBanner.execute();
    expect(removed.bannerImageUrl).toBeNull();
    expect(del).toHaveBeenCalledWith('site/how-to-buy/b.jpg');
  });

  it('if saving the banner fails, the uploaded file is deleted', async () => {
    const { repo, setBanner, del } = setup();
    vi.spyOn(repo, 'save').mockRejectedValueOnce(new Error('db down'));
    await expect(setBanner.execute('site/how-to-buy/x.jpg')).rejects.toThrow('db down');
    expect(del).toHaveBeenCalledWith('site/how-to-buy/x.jpg');
  });
});

import { describe, expect, it, vi } from 'vitest';
import type { MediaStorage } from '../../../shared/application/ports/media-storage.port.js';
import { BusinessRuleError } from '../../../shared/domain/domain.error.js';
import { DEFAULT_FAQ_PAGE, type FaqPageContent } from '../domain/faq-page.js';
import { InMemoryFaqPageRepository } from '../testing/in-memory-faq-page.repository.js';
import {
  GetFaqPageUseCase,
  RemoveFaqBannerUseCase,
  SetFaqBannerUseCase,
  UpdateFaqPageUseCase,
} from './faq-page.use-cases.js';

function content(): FaqPageContent {
  const { bannerImage: _b, updatedAt: _u, ...page } = structuredClone(DEFAULT_FAQ_PAGE);
  return page;
}

function setup() {
  const repo = new InMemoryFaqPageRepository();
  const del = vi.fn<MediaStorage['delete']>().mockResolvedValue(undefined);
  const media: MediaStorage = { url: (key) => `http://cdn.test/media/${key}`, delete: del };
  return {
    repo,
    del,
    get: new GetFaqPageUseCase(repo, media),
    update: new UpdateFaqPageUseCase(repo, media),
    setBanner: new SetFaqBannerUseCase(repo, media),
    removeBanner: new RemoveFaqBannerUseCase(repo, media),
  };
}

describe('FAQ page', () => {
  it('unedited, returns what the site shows today, without a custom banner', async () => {
    const view = await setup().get.execute();
    expect(view.banner.title).toBe('Frequently Asked Questions');
    expect(view.sections.map((s) => s.title)).toEqual(['Our Farm and Products', 'Quotes and Orders', 'Payment', 'Shipping and Logistics']);
    expect(view.closing.ctaLabel).toBe('Contact Sales');
    expect(view.bannerImageUrl).toBeNull();
    expect(view.updatedAt).toBeNull();
  });

  it('saves trimmed texts and keeps the banner image', async () => {
    const { update, setBanner } = setup();
    await setBanner.execute('site/faq/b.jpg');
    const input = content();
    input.sections = [{ title: ' Returns ', items: [{ question: ' Can I return a box? ', answer: ' Contact sales. ' }] }];
    const view = await update.execute(input);
    expect(view.sections).toEqual([{ title: 'Returns', items: [{ question: 'Can I return a box?', answer: 'Contact sales.' }] }]);
    expect(view.bannerImageUrl).toBe('http://cdn.test/media/site/faq/b.jpg');
  });

  it('rejects bad counts, empty answers and repeated titles or questions', async () => {
    const { update } = setup();
    const bad = (patch: (c: FaqPageContent) => void) => {
      const c = content();
      patch(c);
      return update.execute(c);
    };
    await expect(bad((c) => (c.sections = []))).rejects.toThrow(/1 to 8 sections/);
    await expect(bad((c) => (c.sections[2].items = []))).rejects.toThrow(BusinessRuleError);
    await expect(bad((c) => (c.sections[0].items[1].answer = '  '))).rejects.toThrow(/Question 2 of section 1/);
    // Same id in the site: case, accents and punctuation don't count.
    await expect(bad((c) => (c.sections[3].items[0].question = 'what payment methods do you accept'))).rejects.toThrow(/repeated/);
    await expect(bad((c) => (c.sections[1].title = 'PAYMENT'))).rejects.toThrow(/repeated/);
    await expect(bad((c) => (c.closing.ctaLabel = ''))).rejects.toThrow(/button/);
  });

  it('replaces the banner deleting the old file, and removes it', async () => {
    const { setBanner, removeBanner, del } = setup();
    await setBanner.execute('site/faq/a.jpg');
    const view = await setBanner.execute('site/faq/b.jpg');
    expect(view.bannerImageUrl).toBe('http://cdn.test/media/site/faq/b.jpg');
    expect(del).toHaveBeenCalledWith('site/faq/a.jpg');
    const removed = await removeBanner.execute();
    expect(removed.bannerImageUrl).toBeNull();
    expect(del).toHaveBeenCalledWith('site/faq/b.jpg');
  });

  it('if saving the banner fails, the uploaded file is deleted', async () => {
    const { repo, setBanner, del } = setup();
    vi.spyOn(repo, 'save').mockRejectedValueOnce(new Error('db down'));
    await expect(setBanner.execute('site/faq/x.jpg')).rejects.toThrow('db down');
    expect(del).toHaveBeenCalledWith('site/faq/x.jpg');
  });
});

import { describe, expect, it, vi } from 'vitest';
import type { MediaStorage } from '../../../shared/application/ports/media-storage.port.js';
import { BusinessRuleError, NotFoundError } from '../../../shared/domain/domain.error.js';
import { DEFAULT_QUALITY_PAGE, type QualityPageContent, type QualityStepIcon } from '../domain/quality-page.js';
import { InMemoryQualityPageRepository } from '../testing/in-memory-quality-page.repository.js';
import {
  GetQualityPageUseCase,
  RemoveQualityImageUseCase,
  SetQualityImageUseCase,
  UpdateQualityPageUseCase,
} from './quality-page.use-cases.js';

function content(): QualityPageContent {
  const { images: _images, updatedAt: _updatedAt, ...page } = structuredClone(DEFAULT_QUALITY_PAGE);
  return page;
}

function setup() {
  const repo = new InMemoryQualityPageRepository();
  const del = vi.fn<MediaStorage['delete']>().mockResolvedValue(undefined);
  const media: MediaStorage = { url: (key) => `http://cdn.test/media/${key}`, delete: del };
  return {
    del,
    get: new GetQualityPageUseCase(repo, media),
    update: new UpdateQualityPageUseCase(repo, media),
    setImage: new SetQualityImageUseCase(repo, media),
    removeImage: new RemoveQualityImageUseCase(repo, media),
  };
}

describe('Quality page', () => {
  it('unedited, returns what the site shows today, without custom images', async () => {
    const view = await setup().get.execute();
    expect(view.banner.title).toBe('Our Quality Standards');
    expect(view.grading.rows).toHaveLength(4);
    expect(view.path.steps.map((s) => s.icon)).toEqual(['scissors', 'drop', 'cube', 'thermometer-cold']);
    expect(view.images).toEqual({ banner: null, 'daily-control': null, traceability: null });
    expect(view.updatedAt).toBeNull();
  });

  it('saves trimmed texts and keeps the images', async () => {
    const { update, setImage } = setup();
    await setImage.execute('traceability', 'site/quality/t.jpg');
    const input = content();
    input.banner.title = '  Quality E2E ';
    input.grading.rows = [{ parameter: ' Stem ', standard: ' 8 mm ' }];
    input.coldChain.measures = [' Record the temperature. '];
    const view = await update.execute(input);
    expect(view.banner.title).toBe('Quality E2E');
    expect(view.grading.rows).toEqual([{ parameter: 'Stem', standard: '8 mm' }]);
    expect(view.coldChain.measures).toEqual(['Record the temperature.']);
    expect(view.images.traceability).toBe('http://cdn.test/media/site/quality/t.jpg');
  });

  it('rejects bad counts, empty items and unknown icons', async () => {
    const { update } = setup();
    const bad = (patch: (c: QualityPageContent) => void) => {
      const c = content();
      patch(c);
      return update.execute(c);
    };
    await expect(bad((c) => (c.certifications.items = c.certifications.items.slice(1)))).rejects.toThrow(/exactly 2/);
    await expect(bad((c) => (c.traceability.points = []))).rejects.toThrow(BusinessRuleError);
    await expect(bad((c) => (c.coldChain.measures[0] = '  '))).rejects.toThrow(/measure 1/);
    await expect(bad((c) => (c.path.steps[0].icon = 'rocket' as QualityStepIcon))).rejects.toThrow(/icon/);
  });

  it('replaces an image deleting the old one, and removes it', async () => {
    const { setImage, removeImage, del } = setup();
    await setImage.execute('banner', 'site/quality/a.jpg');
    const view = await setImage.execute('banner', 'site/quality/b.jpg');
    expect(view.images.banner).toBe('http://cdn.test/media/site/quality/b.jpg');
    expect(del).toHaveBeenCalledWith('site/quality/a.jpg');
    const removed = await removeImage.execute('banner');
    expect(removed.images.banner).toBeNull();
    expect(del).toHaveBeenCalledWith('site/quality/b.jpg');
  });

  it('an unknown slot is a 404 and the uploaded file is deleted', async () => {
    const { setImage, del } = setup();
    await expect(setImage.execute('logo', 'site/quality/x.jpg')).rejects.toThrow(NotFoundError);
    expect(del).toHaveBeenCalledWith('site/quality/x.jpg');
  });
});

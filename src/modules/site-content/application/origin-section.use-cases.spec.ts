import { describe, expect, it, vi } from 'vitest';
import type { MediaStorage } from '../../../shared/application/ports/media-storage.port.js';
import { BusinessRuleError } from '../../../shared/domain/domain.error.js';
import { DEFAULT_ORIGIN, type OriginContent } from '../domain/origin-section.js';
import { InMemoryOriginSectionRepository } from '../testing/in-memory-origin-section.repository.js';
import {
  GetOriginSectionUseCase,
  RemoveOriginImageUseCase,
  SetOriginImageUseCase,
  UpdateOriginSectionUseCase,
} from './origin-section.use-cases.js';

const content: OriginContent = {
  eyebrow: ' Our roots ',
  title: ' The valley ',
  text: ' Text ',
  cta: { label: ' Meet us ', href: ' /farm ' },
};

function setup() {
  const repo = new InMemoryOriginSectionRepository();
  const del = vi.fn<MediaStorage['delete']>().mockResolvedValue(undefined);
  const media: MediaStorage = { url: (key) => `http://cdn.test/media/${key}`, delete: del };
  return {
    del,
    get: new GetOriginSectionUseCase(repo, media),
    update: new UpdateOriginSectionUseCase(repo, media),
    setImage: new SetOriginImageUseCase(repo, media),
    removeImage: new RemoveOriginImageUseCase(repo, media),
  };
}

describe('Our Origin', () => {
  it('unedited, returns the default content, without a custom image', async () => {
    const { get } = setup();
    expect(await get.execute()).toMatchObject({ title: DEFAULT_ORIGIN.title, imageUrl: null, updatedAt: null });
  });

  it('saves the trimmed content and keeps the image', async () => {
    const { update, setImage, get } = setup();
    await setImage.execute('site/home/origin/a.jpg');
    await update.execute(content);
    expect(await get.execute()).toMatchObject({
      eyebrow: 'Our roots',
      title: 'The valley',
      text: 'Text',
      cta: { label: 'Meet us', href: '/farm' },
      imageUrl: 'http://cdn.test/media/site/home/origin/a.jpg',
    });
  });

  it('uploading the image before editing starts from the default content', async () => {
    const { setImage } = setup();
    const view = await setImage.execute('site/home/origin/a.jpg');
    expect(view.title).toBe(DEFAULT_ORIGIN.title);
    expect(view.updatedAt).toBeInstanceOf(Date);
  });

  it('changing the image deletes the previous one; removing it deletes it and goes back to null', async () => {
    const { setImage, removeImage, del } = setup();
    await setImage.execute('site/home/origin/a.jpg');
    await setImage.execute('site/home/origin/b.jpg');
    expect(del).toHaveBeenCalledWith('site/home/origin/a.jpg');
    expect((await removeImage.execute()).imageUrl).toBeNull();
    expect(del).toHaveBeenCalledWith('site/home/origin/b.jpg');
  });

  it('blocks dangerous links in the button', async () => {
    const { update } = setup();
    await expect(
      update.execute({ ...content, cta: { label: 'X', href: 'javascript:alert(1)' } }),
    ).rejects.toThrow(BusinessRuleError);
  });
});

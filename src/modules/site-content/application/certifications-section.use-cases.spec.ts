import { describe, expect, it, vi } from 'vitest';
import type { MediaStorage } from '../../../shared/application/ports/media-storage.port.js';
import { BusinessRuleError } from '../../../shared/domain/domain.error.js';
import {
  DEFAULT_CERTIFICATIONS,
  MAX_CERTIFICATIONS,
  type CertificationsContent,
} from '../domain/certifications-section.js';
import { InMemoryCertificationsSectionRepository } from '../testing/in-memory-certifications-section.repository.js';
import {
  GetCertificationsSectionUseCase,
  RemoveCertificationsImageUseCase,
  SetCertificationsImageUseCase,
  UpdateCertificationsSectionUseCase,
} from './certifications-section.use-cases.js';

const content: CertificationsContent = {
  title: ' Certified ',
  intro: ' Intro ',
  cta: { label: ' Quality ', href: ' /quality ' },
  items: [
    { name: ' Flor Ecuador ', text: ' Text 1 ' },
    { name: ' Rainforest Alliance ', text: ' Text 2 ' },
    { name: ' BASC ', text: ' Text 3 ' },
  ],
};

function setup() {
  const repo = new InMemoryCertificationsSectionRepository();
  const del = vi.fn<MediaStorage['delete']>().mockResolvedValue(undefined);
  const media: MediaStorage = { url: (key) => `http://cdn.test/media/${key}`, delete: del };
  return {
    del,
    get: new GetCertificationsSectionUseCase(repo, media),
    update: new UpdateCertificationsSectionUseCase(repo, media),
    setImage: new SetCertificationsImageUseCase(repo, media),
    removeImage: new RemoveCertificationsImageUseCase(repo, media),
  };
}

describe('Certifications', () => {
  it('unedited, returns the two current certifications of the site', async () => {
    const view = await setup().get.execute();
    expect(view.items.map((i) => i.name)).toEqual(['Flor Ecuador', 'BASC Certified']);
    expect(view).toMatchObject({ title: DEFAULT_CERTIFICATIONS.title, imageUrl: null, updatedAt: null });
  });

  it('saves the trimmed list, in order, and keeps the image', async () => {
    const { update, setImage, get } = setup();
    await setImage.execute('site/home/certifications/a.jpg');
    await update.execute(content);
    const view = await get.execute();
    expect(view.items).toEqual([
      { name: 'Flor Ecuador', text: 'Text 1' },
      { name: 'Rainforest Alliance', text: 'Text 2' },
      { name: 'BASC', text: 'Text 3' },
    ]);
    expect(view.cta).toEqual({ label: 'Quality', href: '/quality' });
    expect(view.imageUrl).toBe('http://cdn.test/media/site/home/certifications/a.jpg');
  });

  it(`requires 1 to ${MAX_CERTIFICATIONS} certifications, each with a name and text`, async () => {
    const { update } = setup();
    await expect(update.execute({ ...content, items: [] })).rejects.toThrow(/at least one/);
    const five = Array.from({ length: 5 }, (_, i) => ({ name: `C${i}`, text: 'x' }));
    await expect(update.execute({ ...content, items: five })).rejects.toThrow(/up to 4/);
    await expect(update.execute({ ...content, items: [{ name: 'X', text: ' ' }] })).rejects.toThrow(
      BusinessRuleError,
    );
  });

  it('blocks dangerous links in the button', async () => {
    await expect(
      setup().update.execute({ ...content, cta: { label: 'X', href: 'javascript:alert(1)' } }),
    ).rejects.toThrow(BusinessRuleError);
  });

  it('changing the image deletes the previous one; removing it deletes it', async () => {
    const { setImage, removeImage, del } = setup();
    await setImage.execute('site/home/certifications/a.jpg');
    await setImage.execute('site/home/certifications/b.jpg');
    expect(del).toHaveBeenCalledWith('site/home/certifications/a.jpg');
    expect((await removeImage.execute()).imageUrl).toBeNull();
    expect(del).toHaveBeenCalledWith('site/home/certifications/b.jpg');
  });
});

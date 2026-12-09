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
    { name: ' Flor Ecuador ', text: ' Texto 1 ' },
    { name: ' Rainforest Alliance ', text: ' Texto 2 ' },
    { name: ' BASC ', text: ' Texto 3 ' },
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

describe('Certificaciones', () => {
  it('sin editar devuelve las dos certificaciones actuales del sitio', async () => {
    const view = await setup().get.execute();
    expect(view.items.map((i) => i.name)).toEqual(['Flor Ecuador', 'BASC Certified']);
    expect(view).toMatchObject({ title: DEFAULT_CERTIFICATIONS.title, imageUrl: null, updatedAt: null });
  });

  it('guarda la lista recortada, en orden, y conserva la imagen', async () => {
    const { update, setImage, get } = setup();
    await setImage.execute('site/home/certifications/a.jpg');
    await update.execute(content);
    const view = await get.execute();
    expect(view.items).toEqual([
      { name: 'Flor Ecuador', text: 'Texto 1' },
      { name: 'Rainforest Alliance', text: 'Texto 2' },
      { name: 'BASC', text: 'Texto 3' },
    ]);
    expect(view.cta).toEqual({ label: 'Quality', href: '/quality' });
    expect(view.imageUrl).toBe('http://cdn.test/media/site/home/certifications/a.jpg');
  });

  it(`exige entre 1 y ${MAX_CERTIFICATIONS} certificaciones, cada una con nombre y texto`, async () => {
    const { update } = setup();
    await expect(update.execute({ ...content, items: [] })).rejects.toThrow(/al menos una/);
    const five = Array.from({ length: 5 }, (_, i) => ({ name: `C${i}`, text: 'x' }));
    await expect(update.execute({ ...content, items: five })).rejects.toThrow(/hasta 4/);
    await expect(update.execute({ ...content, items: [{ name: 'X', text: ' ' }] })).rejects.toThrow(
      BusinessRuleError,
    );
  });

  it('bloquea enlaces peligrosos en el botón', async () => {
    await expect(
      setup().update.execute({ ...content, cta: { label: 'X', href: 'javascript:alert(1)' } }),
    ).rejects.toThrow(BusinessRuleError);
  });

  it('cambiar la imagen borra la anterior; quitarla la borra', async () => {
    const { setImage, removeImage, del } = setup();
    await setImage.execute('site/home/certifications/a.jpg');
    await setImage.execute('site/home/certifications/b.jpg');
    expect(del).toHaveBeenCalledWith('site/home/certifications/a.jpg');
    expect((await removeImage.execute()).imageUrl).toBeNull();
    expect(del).toHaveBeenCalledWith('site/home/certifications/b.jpg');
  });
});

import { describe, expect, it, vi } from 'vitest';
import type { MediaStorage } from '../../../shared/application/ports/media-storage.port.js';
import { BusinessRuleError } from '../../../shared/domain/domain.error.js';
import {
  DEFAULT_HOW_TO_BUY,
  MAX_HOW_TO_BUY_PATHS,
  type HowToBuyContent,
} from '../domain/how-to-buy-section.js';
import { InMemoryHowToBuySectionRepository } from '../testing/in-memory-how-to-buy-section.repository.js';
import {
  GetHowToBuySectionUseCase,
  RemoveHowToBuyImageUseCase,
  SetHowToBuyImageUseCase,
  UpdateHowToBuySectionUseCase,
} from './how-to-buy-section.use-cases.js';

const content: HowToBuyContent = {
  title: ' Dos caminos ',
  text: ' Texto ',
  cta: { label: ' Cómo funciona ', href: ' /how-to-buy ' },
  items: [
    { title: ' Ya importo ', text: ' Uno ' },
    { title: ' Soy nuevo ', text: ' Dos ' },
    { title: ' Distribuidor ', text: ' Tres ' },
  ],
};

function setup() {
  const repo = new InMemoryHowToBuySectionRepository();
  const del = vi.fn<MediaStorage['delete']>().mockResolvedValue(undefined);
  const media: MediaStorage = { url: (key) => `http://cdn.test/media/${key}`, delete: del };
  return {
    del,
    get: new GetHowToBuySectionUseCase(repo, media),
    update: new UpdateHowToBuySectionUseCase(repo, media),
    setImage: new SetHowToBuyImageUseCase(repo, media),
    removeImage: new RemoveHowToBuyImageUseCase(repo, media),
  };
}

describe('How to buy', () => {
  it('sin editar devuelve los dos caminos actuales del sitio', async () => {
    const view = await setup().get.execute();
    expect(view.items.map((i) => i.title)).toEqual(['I Already Import From Ecuador', "I'm New to Importing"]);
    expect(view).toMatchObject({ title: DEFAULT_HOW_TO_BUY.title, imageUrl: null, updatedAt: null });
  });

  it('guarda los caminos recortados, en orden, y conserva la imagen', async () => {
    const { update, setImage, get } = setup();
    await setImage.execute('site/home/how-to-buy/a.jpg');
    await update.execute(content);
    const view = await get.execute();
    expect(view).toMatchObject({ title: 'Dos caminos', text: 'Texto', cta: { label: 'Cómo funciona', href: '/how-to-buy' } });
    expect(view.items).toEqual([
      { title: 'Ya importo', text: 'Uno' },
      { title: 'Soy nuevo', text: 'Dos' },
      { title: 'Distribuidor', text: 'Tres' },
    ]);
    expect(view.imageUrl).toBe('http://cdn.test/media/site/home/how-to-buy/a.jpg');
  });

  it(`exige entre 1 y ${MAX_HOW_TO_BUY_PATHS} caminos completos y un botón seguro`, async () => {
    const { update } = setup();
    await expect(update.execute({ ...content, items: [] })).rejects.toThrow(/al menos un camino/);
    const five = Array.from({ length: 5 }, (_, i) => ({ title: `C${i}`, text: 'x' }));
    await expect(update.execute({ ...content, items: five })).rejects.toThrow(/hasta 4/);
    await expect(update.execute({ ...content, items: [{ title: 'X', text: ' ' }] })).rejects.toThrow(BusinessRuleError);
    await expect(
      update.execute({ ...content, cta: { label: 'X', href: 'javascript:alert(1)' } }),
    ).rejects.toThrow(BusinessRuleError);
  });

  it('cambiar la imagen borra la anterior; quitarla la borra', async () => {
    const { setImage, removeImage, del } = setup();
    await setImage.execute('site/home/how-to-buy/a.jpg');
    await setImage.execute('site/home/how-to-buy/b.jpg');
    expect(del).toHaveBeenCalledWith('site/home/how-to-buy/a.jpg');
    expect((await removeImage.execute()).imageUrl).toBeNull();
    expect(del).toHaveBeenCalledWith('site/home/how-to-buy/b.jpg');
  });
});

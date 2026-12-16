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
  title: ' Two paths ',
  text: ' Text ',
  cta: { label: ' How it works ', href: ' /how-to-buy ' },
  items: [
    { title: ' I already import ', text: ' One ' },
    { title: ' I am new ', text: ' Two ' },
    { title: ' Distributor ', text: ' Three ' },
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
  it('unedited, returns the two current paths of the site', async () => {
    const view = await setup().get.execute();
    expect(view.items.map((i) => i.title)).toEqual(['I Already Import From Ecuador', "I'm New to Importing"]);
    expect(view).toMatchObject({ title: DEFAULT_HOW_TO_BUY.title, imageUrl: null, updatedAt: null });
  });

  it('saves the trimmed paths, in order, and keeps the image', async () => {
    const { update, setImage, get } = setup();
    await setImage.execute('site/home/how-to-buy/a.jpg');
    await update.execute(content);
    const view = await get.execute();
    expect(view).toMatchObject({ title: 'Two paths', text: 'Text', cta: { label: 'How it works', href: '/how-to-buy' } });
    expect(view.items).toEqual([
      { title: 'I already import', text: 'One' },
      { title: 'I am new', text: 'Two' },
      { title: 'Distributor', text: 'Three' },
    ]);
    expect(view.imageUrl).toBe('http://cdn.test/media/site/home/how-to-buy/a.jpg');
  });

  it(`requires 1 to ${MAX_HOW_TO_BUY_PATHS} complete paths and a safe button`, async () => {
    const { update } = setup();
    await expect(update.execute({ ...content, items: [] })).rejects.toThrow(/at least one path/);
    const five = Array.from({ length: 5 }, (_, i) => ({ title: `C${i}`, text: 'x' }));
    await expect(update.execute({ ...content, items: five })).rejects.toThrow(/up to 4/);
    await expect(update.execute({ ...content, items: [{ title: 'X', text: ' ' }] })).rejects.toThrow(BusinessRuleError);
    await expect(
      update.execute({ ...content, cta: { label: 'X', href: 'javascript:alert(1)' } }),
    ).rejects.toThrow(BusinessRuleError);
  });

  it('changing the image deletes the previous one; removing it deletes it', async () => {
    const { setImage, removeImage, del } = setup();
    await setImage.execute('site/home/how-to-buy/a.jpg');
    await setImage.execute('site/home/how-to-buy/b.jpg');
    expect(del).toHaveBeenCalledWith('site/home/how-to-buy/a.jpg');
    expect((await removeImage.execute()).imageUrl).toBeNull();
    expect(del).toHaveBeenCalledWith('site/home/how-to-buy/b.jpg');
  });
});

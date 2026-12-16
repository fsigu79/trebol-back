import { describe, expect, it, vi } from 'vitest';
import type { MediaStorage } from '../../../shared/application/ports/media-storage.port.js';
import {
  BusinessRuleError,
  NotFoundError,
} from '../../../shared/domain/domain.error.js';
import { MAX_HERO_SLIDES, type HeroSlideContent } from '../domain/hero-slide.js';
import { InMemoryHeroSlideRepository } from '../testing/in-memory-hero-slide.repository.js';
import {
  CreateHeroSlideUseCase,
  DeleteHeroSlideUseCase,
  GetHeroSlideUseCase,
  ListHeroSlidesUseCase,
  ListPublishedHeroSlidesUseCase,
  RemoveHeroSlideImageUseCase,
  ReorderHeroSlidesUseCase,
  SetHeroSlideImageUseCase,
  UpdateHeroSlideUseCase,
} from './hero-slides.use-cases.js';

const slide = (title: string, isActive = true): HeroSlideContent => ({
  title,
  text: `Text for ${title}`,
  primaryCta: { label: 'View', href: '#product-lines' },
  secondaryCta: { label: 'Get a quote', href: '#closing' },
  isActive,
});

const MISSING = '00000000-0000-4000-8000-000000000999';

function setup() {
  const repo = new InMemoryHeroSlideRepository();
  const del = vi.fn<MediaStorage['delete']>().mockResolvedValue(undefined);
  const media: MediaStorage = { url: (key) => `http://cdn.test/media/${key}`, delete: del };
  return {
    repo,
    del,
    create: new CreateHeroSlideUseCase(repo, media),
    update: new UpdateHeroSlideUseCase(repo, media),
    remove: new DeleteHeroSlideUseCase(repo, media),
    get: new GetHeroSlideUseCase(repo, media),
    listAll: new ListHeroSlidesUseCase(repo, media),
    listPublished: new ListPublishedHeroSlidesUseCase(repo, media),
    setImage: new SetHeroSlideImageUseCase(repo, media),
    removeImage: new RemoveHeroSlideImageUseCase(repo, media),
    reorder: new ReorderHeroSlidesUseCase(repo, media),
  };
}

describe('Hero slides', () => {
  it('creates several slides, each at the end of the carousel', async () => {
    const { create, listAll } = setup();
    await create.execute(slide('One'));
    await create.execute(slide('Two'));
    await create.execute(slide('Three'));

    const all = await listAll.execute();
    expect(all.map((s) => [s.title, s.position])).toEqual([
      ['One', 0],
      ['Two', 1],
      ['Three', 2],
    ]);
    expect(all[0]).not.toHaveProperty('imageKey');
    expect(all[0].imageUrl).toBeNull();
  });

  it(`allows no more than ${MAX_HERO_SLIDES} slides`, async () => {
    const { create } = setup();
    for (let i = 0; i < MAX_HERO_SLIDES; i++) await create.execute(slide(`S${i}`));
    await expect(create.execute(slide('One more'))).rejects.toThrow(BusinessRuleError);
  });

  it('validates the content on create and on edit', async () => {
    const { create, update } = setup();
    const bad = { ...slide('X'), primaryCta: { label: 'X', href: 'javascript:alert(1)' } };
    await expect(create.execute(bad)).rejects.toThrow(BusinessRuleError);
    const { id } = await create.execute(slide('One'));
    await expect(update.execute(id, bad)).rejects.toThrow(BusinessRuleError);
  });

  it('the public view shows only active ones, in order', async () => {
    const { create, listPublished } = setup();
    await create.execute(slide('One'));
    await create.execute(slide('Hidden', false));
    await create.execute(slide('Three'));
    expect((await listPublished.execute()).map((s) => s.title)).toEqual(['One', 'Three']);
  });

  it('editing changes texts and status, and keeps image and position', async () => {
    const { create, setImage, update } = setup();
    await create.execute(slide('One'));
    const { id } = await create.execute(slide('Two'));
    await setImage.execute(id, 'site/home/hero/a.png');

    const edited = await update.execute(id, slide('Two edited', false));
    expect(edited).toMatchObject({
      title: 'Two edited',
      isActive: false,
      position: 1,
      imageUrl: 'http://cdn.test/media/site/home/hero/a.png',
    });
  });

  it('changing the image deletes the previous one', async () => {
    const { create, setImage, del } = setup();
    const { id } = await create.execute(slide('One'));
    await setImage.execute(id, 'site/home/hero/a.png');
    await setImage.execute(id, 'site/home/hero/b.png');
    expect(del).toHaveBeenCalledWith('site/home/hero/a.png');
    expect(del).not.toHaveBeenCalledWith('site/home/hero/b.png');
  });

  it('if it cannot be saved, deletes the just-uploaded image', async () => {
    const { create, setImage, repo, del } = setup();
    const { id } = await create.execute(slide('One'));
    repo.failNextUpdate = true;
    await expect(setImage.execute(id, 'site/home/hero/new.png')).rejects.toThrow('db down');
    expect(del).toHaveBeenCalledWith('site/home/hero/new.png');
  });

  it('uploading an image to a missing slide gives 404 and leaves no file', async () => {
    const { setImage, del } = setup();
    await expect(setImage.execute(MISSING, 'site/home/hero/x.png')).rejects.toThrow(NotFoundError);
    expect(del).toHaveBeenCalledWith('site/home/hero/x.png');
  });

  it('removing the image deletes it from storage', async () => {
    const { create, setImage, removeImage, del } = setup();
    const { id } = await create.execute(slide('One'));
    await setImage.execute(id, 'site/home/hero/a.png');
    expect((await removeImage.execute(id)).imageUrl).toBeNull();
    expect(del).toHaveBeenCalledWith('site/home/hero/a.png');
  });

  it('deleting a slide also deletes its image', async () => {
    const { create, setImage, remove, listAll, del } = setup();
    const { id } = await create.execute(slide('One'));
    await setImage.execute(id, 'site/home/hero/a.png');
    await remove.execute(id);
    expect(await listAll.execute()).toEqual([]);
    expect(del).toHaveBeenCalledWith('site/home/hero/a.png');
  });

  it('get, update, delete and image on a missing id give NotFound', async () => {
    const { get, update, remove, removeImage } = setup();
    await expect(get.execute(MISSING)).rejects.toThrow(NotFoundError);
    await expect(update.execute(MISSING, slide('X'))).rejects.toThrow(NotFoundError);
    await expect(remove.execute(MISSING)).rejects.toThrow(NotFoundError);
    await expect(removeImage.execute(MISSING)).rejects.toThrow(NotFoundError);
  });

  it('reorders with every id; an incomplete order is rejected', async () => {
    const { create, reorder } = setup();
    const a = await create.execute(slide('A'));
    const b = await create.execute(slide('B'));
    const c = await create.execute(slide('C'));

    const reordered = await reorder.execute([c.id, a.id, b.id]);
    expect(reordered.map((s) => s.title)).toEqual(['C', 'A', 'B']);
    await expect(reorder.execute([a.id, b.id])).rejects.toThrow(BusinessRuleError);
  });

  it('a new slide after deleting goes at the end', async () => {
    const { create, remove, listAll } = setup();
    const a = await create.execute(slide('A'));
    await create.execute(slide('B'));
    await remove.execute(a.id);
    await create.execute(slide('C'));
    expect((await listAll.execute()).map((s) => s.title)).toEqual(['B', 'C']);
  });
});

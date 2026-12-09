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
  text: `Texto de ${title}`,
  primaryCta: { label: 'Ver', href: '#product-lines' },
  secondaryCta: { label: 'Cotizar', href: '#closing' },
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

describe('Slides del hero', () => {
  it('crea varios slides, cada uno al final del carrusel', async () => {
    const { create, listAll } = setup();
    await create.execute(slide('Uno'));
    await create.execute(slide('Dos'));
    await create.execute(slide('Tres'));

    const all = await listAll.execute();
    expect(all.map((s) => [s.title, s.position])).toEqual([
      ['Uno', 0],
      ['Dos', 1],
      ['Tres', 2],
    ]);
    expect(all[0]).not.toHaveProperty('imageKey');
    expect(all[0].imageUrl).toBeNull();
  });

  it(`no permite más de ${MAX_HERO_SLIDES} slides`, async () => {
    const { create } = setup();
    for (let i = 0; i < MAX_HERO_SLIDES; i++) await create.execute(slide(`S${i}`));
    await expect(create.execute(slide('Uno más'))).rejects.toThrow(BusinessRuleError);
  });

  it('valida el contenido al crear y al editar', async () => {
    const { create, update } = setup();
    const bad = { ...slide('X'), primaryCta: { label: 'X', href: 'javascript:alert(1)' } };
    await expect(create.execute(bad)).rejects.toThrow(BusinessRuleError);
    const { id } = await create.execute(slide('Uno'));
    await expect(update.execute(id, bad)).rejects.toThrow(BusinessRuleError);
  });

  it('lo público muestra solo los activos, en orden', async () => {
    const { create, listPublished } = setup();
    await create.execute(slide('Uno'));
    await create.execute(slide('Oculto', false));
    await create.execute(slide('Tres'));
    expect((await listPublished.execute()).map((s) => s.title)).toEqual(['Uno', 'Tres']);
  });

  it('editar cambia textos y estado, y conserva imagen y posición', async () => {
    const { create, setImage, update } = setup();
    await create.execute(slide('Uno'));
    const { id } = await create.execute(slide('Dos'));
    await setImage.execute(id, 'site/home/hero/a.png');

    const edited = await update.execute(id, slide('Dos editado', false));
    expect(edited).toMatchObject({
      title: 'Dos editado',
      isActive: false,
      position: 1,
      imageUrl: 'http://cdn.test/media/site/home/hero/a.png',
    });
  });

  it('cambiar la imagen borra la anterior', async () => {
    const { create, setImage, del } = setup();
    const { id } = await create.execute(slide('Uno'));
    await setImage.execute(id, 'site/home/hero/a.png');
    await setImage.execute(id, 'site/home/hero/b.png');
    expect(del).toHaveBeenCalledWith('site/home/hero/a.png');
    expect(del).not.toHaveBeenCalledWith('site/home/hero/b.png');
  });

  it('si no se puede guardar, borra la imagen recién subida', async () => {
    const { create, setImage, repo, del } = setup();
    const { id } = await create.execute(slide('Uno'));
    repo.failNextUpdate = true;
    await expect(setImage.execute(id, 'site/home/hero/nueva.png')).rejects.toThrow('db caída');
    expect(del).toHaveBeenCalledWith('site/home/hero/nueva.png');
  });

  it('subir imagen a un slide que no existe da 404 y no deja el archivo', async () => {
    const { setImage, del } = setup();
    await expect(setImage.execute(MISSING, 'site/home/hero/x.png')).rejects.toThrow(NotFoundError);
    expect(del).toHaveBeenCalledWith('site/home/hero/x.png');
  });

  it('quitar la imagen la borra del almacenamiento', async () => {
    const { create, setImage, removeImage, del } = setup();
    const { id } = await create.execute(slide('Uno'));
    await setImage.execute(id, 'site/home/hero/a.png');
    expect((await removeImage.execute(id)).imageUrl).toBeNull();
    expect(del).toHaveBeenCalledWith('site/home/hero/a.png');
  });

  it('borrar un slide borra también su imagen', async () => {
    const { create, setImage, remove, listAll, del } = setup();
    const { id } = await create.execute(slide('Uno'));
    await setImage.execute(id, 'site/home/hero/a.png');
    await remove.execute(id);
    expect(await listAll.execute()).toEqual([]);
    expect(del).toHaveBeenCalledWith('site/home/hero/a.png');
  });

  it('get, update, delete e imagen sobre un id inexistente dan NotFound', async () => {
    const { get, update, remove, removeImage } = setup();
    await expect(get.execute(MISSING)).rejects.toThrow(NotFoundError);
    await expect(update.execute(MISSING, slide('X'))).rejects.toThrow(NotFoundError);
    await expect(remove.execute(MISSING)).rejects.toThrow(NotFoundError);
    await expect(removeImage.execute(MISSING)).rejects.toThrow(NotFoundError);
  });

  it('reordena con todos los ids; un orden incompleto se rechaza', async () => {
    const { create, reorder } = setup();
    const a = await create.execute(slide('A'));
    const b = await create.execute(slide('B'));
    const c = await create.execute(slide('C'));

    const reordered = await reorder.execute([c.id, a.id, b.id]);
    expect(reordered.map((s) => s.title)).toEqual(['C', 'A', 'B']);
    await expect(reorder.execute([a.id, b.id])).rejects.toThrow(BusinessRuleError);
  });

  it('un slide nuevo después de borrar queda al final', async () => {
    const { create, remove, listAll } = setup();
    const a = await create.execute(slide('A'));
    await create.execute(slide('B'));
    await remove.execute(a.id);
    await create.execute(slide('C'));
    expect((await listAll.execute()).map((s) => s.title)).toEqual(['B', 'C']);
  });
});

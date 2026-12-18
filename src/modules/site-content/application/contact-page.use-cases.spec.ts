import { describe, expect, it, vi } from 'vitest';
import type { MediaStorage } from '../../../shared/application/ports/media-storage.port.js';
import { BusinessRuleError, NotFoundError } from '../../../shared/domain/domain.error.js';
import {
  DEFAULT_CONTACT_PAGE,
  DEFAULT_SALES_PEOPLE_IDS,
  MAX_SALES_PEOPLE,
  type ContactPageContent,
} from '../domain/contact-page.js';
import { InMemoryContactPageRepository } from '../testing/in-memory-contact-page.repository.js';
import {
  GetContactPageUseCase,
  RemoveContactBannerImageUseCase,
  RemoveSalesPersonPhotoUseCase,
  SetContactBannerImageUseCase,
  SetSalesPersonPhotoUseCase,
  UpdateContactPageUseCase,
} from './contact-page.use-cases.js';

const { juana, thais } = DEFAULT_SALES_PEOPLE_IDS;

const content = (people: ContactPageContent['team']['people']): ContactPageContent => ({
  banner: { title: ' Contact ', subtitle: ' Talk to us ' },
  team: { title: ' Team ', subtitle: '', people },
  hours: { label: 'Hours:', text: ' Mon–Fri ' },
});
const person = (name: string, id?: string) => ({
  ...(id ? { id } : {}),
  name: ` ${name} `,
  role: 'Sales',
  whatsapp: '+593 99 869 8662',
  email: ` ${name.split(' ')[0]}@Trebol.com `,
});

function setup() {
  const repo = new InMemoryContactPageRepository();
  const del = vi.fn<MediaStorage['delete']>().mockResolvedValue(undefined);
  const media: MediaStorage = { url: (key) => `http://cdn.test/media/${key}`, delete: del };
  return {
    repo,
    del,
    get: new GetContactPageUseCase(repo, media),
    update: new UpdateContactPageUseCase(repo, media),
    setBanner: new SetContactBannerImageUseCase(repo, media),
    removeBanner: new RemoveContactBannerImageUseCase(repo, media),
    setPhoto: new SetSalesPersonPhotoUseCase(repo, media),
    removePhoto: new RemoveSalesPersonPhotoUseCase(repo, media),
  };
}

describe('Contact Us page', () => {
  it('unedited, returns what the site shows today (with the default people ids)', async () => {
    const view = await setup().get.execute();
    expect(view.banner).toEqual({ ...DEFAULT_CONTACT_PAGE.banner, imageUrl: null });
    expect(view.team.people.map((p) => [p.id, p.name, p.photoUrl])).toEqual([
      [juana, 'Juana Cabrera', null],
      [thais, 'Thais Espinosa', null],
    ]);
    expect(view.updatedAt).toBeNull();
  });

  it('saves trimmed texts; known people keep their id and photo, new ones get an id', async () => {
    const { update, setPhoto } = setup();
    await setPhoto.execute(juana, 'site/contact/team/j.jpg');
    const view = await update.execute(content([person('Ana Perez'), person('Juana C', juana)]));

    expect(view.banner).toEqual({ title: 'Contact', subtitle: 'Talk to us', imageUrl: null });
    expect(view.hours).toEqual({ label: 'Hours:', text: 'Mon–Fri' });
    const [ana, j] = view.team.people;
    expect(ana).toMatchObject({ name: 'Ana Perez', email: 'ana@trebol.com', photoUrl: null });
    expect(ana.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(ana.id).not.toBe(thais);
    expect(j).toMatchObject({ id: juana, name: 'Juana C', photoUrl: 'http://cdn.test/media/site/contact/team/j.jpg' });
  });

  it('deletes the photo of a person removed from the team', async () => {
    const { update, setPhoto, del } = setup();
    await setPhoto.execute(thais, 'site/contact/team/t.jpg');
    await update.execute(content([person('Juana', juana)]));
    expect(del).toHaveBeenCalledWith('site/contact/team/t.jpg');
  });

  it('rejects an empty team, too many people, bad contact data and duplicates', async () => {
    const { update } = setup();
    await expect(update.execute(content([]))).rejects.toThrow(BusinessRuleError);
    const many = Array.from({ length: MAX_SALES_PEOPLE + 1 }, (_, i) => person(`P ${i}`));
    await expect(update.execute(content(many))).rejects.toThrow(/up to 6/);
    await expect(update.execute(content([{ ...person('A'), whatsapp: '12' }]))).rejects.toThrow(/WhatsApp/);
    await expect(update.execute(content([{ ...person('A'), email: 'nope' }]))).rejects.toThrow(/email/);
    await expect(update.execute(content([person('A', juana), person('B', juana)]))).rejects.toThrow(/twice/);
  });

  it('replaces the banner image deleting the old one, and removes it', async () => {
    const { setBanner, removeBanner, del } = setup();
    await setBanner.execute('site/contact/banner/a.jpg');
    const view = await setBanner.execute('site/contact/banner/b.jpg');
    expect(view.banner.imageUrl).toBe('http://cdn.test/media/site/contact/banner/b.jpg');
    expect(del).toHaveBeenCalledWith('site/contact/banner/a.jpg');

    const removed = await removeBanner.execute();
    expect(removed.banner.imageUrl).toBeNull();
    expect(del).toHaveBeenCalledWith('site/contact/banner/b.jpg');
  });

  it("a photo for someone not on the team is a 404 and the new file is deleted", async () => {
    const { setPhoto, del } = setup();
    await expect(setPhoto.execute('not-a-person', 'site/contact/team/x.jpg')).rejects.toThrow(NotFoundError);
    expect(del).toHaveBeenCalledWith('site/contact/team/x.jpg');
  });

  it('replaces and removes a photo, keeping the rest of the page', async () => {
    const { setPhoto, removePhoto, setBanner, del } = setup();
    await setBanner.execute('site/contact/banner/a.jpg');
    await setPhoto.execute(juana, 'site/contact/team/1.jpg');
    await setPhoto.execute(juana, 'site/contact/team/2.jpg');
    expect(del).toHaveBeenCalledWith('site/contact/team/1.jpg');

    const view = await removePhoto.execute(juana);
    expect(view.team.people[0].photoUrl).toBeNull();
    expect(view.banner.imageUrl).toBe('http://cdn.test/media/site/contact/banner/a.jpg');
    expect(del).toHaveBeenCalledWith('site/contact/team/2.jpg');
  });
});

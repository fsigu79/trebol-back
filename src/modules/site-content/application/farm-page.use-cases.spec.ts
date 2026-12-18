import { describe, expect, it, vi } from 'vitest';
import type { MediaStorage } from '../../../shared/application/ports/media-storage.port.js';
import { BusinessRuleError, NotFoundError } from '../../../shared/domain/domain.error.js';
import {
  DEFAULT_FARM_PAGE,
  DEFAULT_FARM_VIDEO_IDS,
  type FarmPageContent,
} from '../domain/farm-page.js';
import { InMemoryFarmPageRepository } from '../testing/in-memory-farm-page.repository.js';
import {
  GetFarmPageUseCase,
  RemoveFarmImageUseCase,
  RemoveFarmVideoThumbnailUseCase,
  SetFarmImageUseCase,
  SetFarmVideoThumbnailUseCase,
  UpdateFarmPageUseCase,
} from './farm-page.use-cases.js';

const [video1, video2] = DEFAULT_FARM_VIDEO_IDS;

/** The default content as the admin sends it (videos with their ids, no thumbnails). */
function content(): FarmPageContent {
  const { images: _images, updatedAt: _updatedAt, ...page } = structuredClone(DEFAULT_FARM_PAGE);
  return { ...page, videos: { ...page.videos, items: page.videos.items.map(({ id, title, url }) => ({ id, title, url })) } };
}

function setup() {
  const repo = new InMemoryFarmPageRepository();
  const del = vi.fn<MediaStorage['delete']>().mockResolvedValue(undefined);
  const media: MediaStorage = { url: (key) => `http://cdn.test/media/${key}`, delete: del };
  return {
    del,
    get: new GetFarmPageUseCase(repo, media),
    update: new UpdateFarmPageUseCase(repo, media),
    setImage: new SetFarmImageUseCase(repo, media),
    removeImage: new RemoveFarmImageUseCase(repo, media),
    setThumb: new SetFarmVideoThumbnailUseCase(repo, media),
    removeThumb: new RemoveFarmVideoThumbnailUseCase(repo, media),
  };
}

describe('Our Farm page', () => {
  it('unedited, returns what the site shows today, without custom images', async () => {
    const view = await setup().get.execute();
    expect(view.banner.title).toBe('Our Farm');
    expect(view.stats).toHaveLength(4);
    expect(view.pillars.map((p) => p.title)).toEqual(['Responsible Practices', 'Our Mission', 'Our Purpose']);
    expect(view.images).toEqual({ banner: null, 'story-main': null, 'story-detail': null, difference: null });
    expect(view.videos.items.map((v) => [v.id, v.thumbnailUrl])).toEqual(DEFAULT_FARM_VIDEO_IDS.map((id) => [id, null]));
    expect(view.updatedAt).toBeNull();
  });

  it('saves trimmed texts and keeps images; known videos keep their thumbnail, new ones get an id', async () => {
    const { update, setImage, setThumb } = setup();
    await setImage.execute('banner', 'site/farm/images/b.jpg');
    await setThumb.execute(video2, 'site/farm/videos/2.jpg');
    const input = content();
    input.banner.title = '  Our Farm in the Andes ';
    input.stats = [{ value: ' 30 ', label: ' Years ' }];
    input.videos.items = [{ title: ' New ', url: 'https://youtu.be/abc' }, { ...input.videos.items[1] }];

    const view = await update.execute(input);
    expect(view.banner.title).toBe('Our Farm in the Andes');
    expect(view.stats).toEqual([{ value: '30', label: 'Years' }]);
    expect(view.images.banner).toBe('http://cdn.test/media/site/farm/images/b.jpg');
    const [added, kept] = view.videos.items;
    expect(added).toMatchObject({ title: 'New', thumbnailUrl: null });
    expect(added.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(kept).toMatchObject({ id: video2, thumbnailUrl: 'http://cdn.test/media/site/farm/videos/2.jpg' });
  });

  it('deletes the thumbnail of a removed video', async () => {
    const { update, setThumb, del } = setup();
    await setThumb.execute(video1, 'site/farm/videos/1.jpg');
    const input = content();
    input.videos.items = input.videos.items.slice(1);
    await update.execute(input);
    expect(del).toHaveBeenCalledWith('site/farm/videos/1.jpg');
  });

  it('rejects bad counts, unsafe links and duplicated videos', async () => {
    const { update } = setup();
    const bad = (patch: (c: FarmPageContent) => void) => {
      const c = content();
      patch(c);
      return update.execute(c);
    };
    await expect(bad((c) => (c.pillars = c.pillars.slice(0, 2)))).rejects.toThrow(/exactly 3 pillars/);
    await expect(bad((c) => (c.stats = []))).rejects.toThrow(BusinessRuleError);
    await expect(bad((c) => (c.videos.channel.url = 'javascript:alert(1)'))).rejects.toThrow(/channel link/);
    await expect(bad((c) => (c.videos.items[0].url = 'ftp://x'))).rejects.toThrow(/Video 1/);
    await expect(bad((c) => (c.videos.items[1].id = video1))).rejects.toThrow(/twice/);
  });

  it('replaces an image deleting the old one, and removes it', async () => {
    const { setImage, removeImage, del } = setup();
    await setImage.execute('story-main', 'site/farm/images/a.jpg');
    const view = await setImage.execute('story-main', 'site/farm/images/b.jpg');
    expect(view.images['story-main']).toBe('http://cdn.test/media/site/farm/images/b.jpg');
    expect(del).toHaveBeenCalledWith('site/farm/images/a.jpg');
    const removed = await removeImage.execute('story-main');
    expect(removed.images['story-main']).toBeNull();
    expect(del).toHaveBeenCalledWith('site/farm/images/b.jpg');
  });

  it('an unknown slot or video is a 404 and the uploaded file is deleted', async () => {
    const { setImage, setThumb, del } = setup();
    await expect(setImage.execute('logo', 'site/farm/images/x.jpg')).rejects.toThrow(NotFoundError);
    expect(del).toHaveBeenCalledWith('site/farm/images/x.jpg');
    await expect(setThumb.execute('nope', 'site/farm/videos/x.jpg')).rejects.toThrow(NotFoundError);
    expect(del).toHaveBeenCalledWith('site/farm/videos/x.jpg');
  });

  it('removes a thumbnail keeping the rest', async () => {
    const { setThumb, removeThumb, setImage, del } = setup();
    await setImage.execute('difference', 'site/farm/images/d.jpg');
    await setThumb.execute(video1, 'site/farm/videos/1.jpg');
    const view = await removeThumb.execute(video1);
    expect(view.videos.items[0].thumbnailUrl).toBeNull();
    expect(view.images.difference).toBe('http://cdn.test/media/site/farm/images/d.jpg');
    expect(del).toHaveBeenCalledWith('site/farm/videos/1.jpg');
  });
});

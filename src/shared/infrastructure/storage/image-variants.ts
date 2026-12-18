import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectDisk, type StorageDisk } from '@nestjs/storage';
import sharp from 'sharp';

/** Name of the disk with the resized copies (inside the media volume, in a folder no media key can reach). */
export const MEDIA_VARIANTS_DISK = 'media-variants';
export const MEDIA_DISK_NAME = 'media';

/**
 * Widths the site may ask for (`/media/<key>?w=960`). A closed list, so nobody can fill the disk
 * with one copy per pixel; the site's srcset uses these same values.
 */
export const IMAGE_VARIANT_WIDTHS = [320, 480, 640, 960, 1280, 1600, 1920, 2560] as const;
export type ImageVariantWidth = (typeof IMAGE_VARIANT_WIDTHS)[number];

export function isImageVariantWidth(value: number): value is ImageVariantWidth {
  return (IMAGE_VARIANT_WIDTHS as readonly number[]).includes(value);
}

/** Larger images (in pixels) are refused rather than decoded: protects the server's memory. */
const MAX_INPUT_PIXELS = 120_000_000;
/**
 * Resizes at the same time. The container has 384 MB: one 8000x6000 photo takes about 220 MB while it
 * is decoded, so copies are made one after another (each one only once, then served from disk).
 */
const MAX_PARALLEL = 1;

/**
 * Resized WebP copies of the uploaded images, made the first time they are asked for and kept on
 * disk (the original is never changed). Smaller than the original, never larger: an image narrower
 * than the asked width is only re-encoded.
 */
@Injectable()
export class ImageVariants {
  private readonly inFlight = new Map<string, Promise<void>>();
  private readonly waiting: (() => void)[] = [];
  private running = 0;

  constructor(
    @InjectDisk(MEDIA_DISK_NAME) private readonly media: StorageDisk,
    @InjectDisk(MEDIA_VARIANTS_DISK) private readonly variants: StorageDisk,
  ) {
    sharp.cache(false); // each file is resized once and then served from disk
    sharp.concurrency(1);
  }

  /** The variants disk, to serve the files from. */
  get disk(): StorageDisk {
    return this.variants;
  }

  /** "site/faq/<uuid>.jpg" + 960 → "site/faq/<uuid>/w960.webp". */
  static keyOf(key: string, width: ImageVariantWidth): string {
    return `${key.replace(/\.[a-z0-9]+$/, '')}/w${width}.webp`;
  }

  /** Makes the copy if it doesn't exist yet and returns its key in the variants disk. 404 if there is no original. */
  async ensure(key: string, width: ImageVariantWidth): Promise<string> {
    const variantKey = ImageVariants.keyOf(key, width);
    if (await this.variants.exists(variantKey)) return variantKey;
    // Two visitors asking for the same copy at once wait for the same job.
    let job = this.inFlight.get(variantKey);
    if (!job) {
      job = this.limited(() => this.render(key, width, variantKey)).finally(() => this.inFlight.delete(variantKey));
      this.inFlight.set(variantKey, job);
    }
    await job;
    return variantKey;
  }

  /** Deletes every copy of an image (when the image itself is deleted or replaced). */
  async deleteAll(key: string): Promise<void> {
    const keys = IMAGE_VARIANT_WIDTHS.map((w) => ImageVariants.keyOf(key, w));
    const existing = (await Promise.all(keys.map(async (k) => ((await this.variants.exists(k)) ? k : null)))).filter(
      (k): k is string => k !== null,
    );
    if (existing.length) await this.variants.delete(existing);
  }

  private async render(key: string, width: ImageVariantWidth, variantKey: string): Promise<void> {
    if (!(await this.media.exists(key))) throw new NotFoundException('File not found');
    const original = await this.media.getBuffer(key);
    const resized = await sharp(original, { limitInputPixels: MAX_INPUT_PIXELS, sequentialRead: true })
      .rotate() // applies the EXIF orientation of phone photos
      .resize({ width, withoutEnlargement: true })
      .webp({ quality: 78, effort: 4 })
      .toBuffer();
    await this.variants.put(variantKey, resized, { contentType: 'image/webp' });
  }

  /** Runs `task` when there is room (at most MAX_PARALLEL at once). */
  private async limited<T>(task: () => Promise<T>): Promise<T> {
    if (this.running >= MAX_PARALLEL) await new Promise<void>((resolve) => this.waiting.push(resolve));
    this.running++;
    try {
      return await task();
    } finally {
      this.running--;
      this.waiting.shift()?.();
    }
  }
}

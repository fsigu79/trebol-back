/**
 * Port for public files already stored (site images).
 * The HTTP adapter handles the upload; the domain only stores the file key.
 */
export interface MediaStorage {
  /** Public URL of the file. */
  url(key: string): string;
  /** Deletes the file. Doesn't fail if it no longer exists. */
  delete(key: string): Promise<void>;
}

export const MEDIA_STORAGE = Symbol('MEDIA_STORAGE');

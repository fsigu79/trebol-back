import type { ContactPage } from './contact-page.js';

/** Persistence port for the "Contact Us" page. */
export interface ContactPageRepository {
  /** null if it was never edited. */
  find(): Promise<ContactPage | null>;
  /** Replaces the whole page (content, banner image and photos). */
  save(page: Omit<ContactPage, 'updatedAt'>): Promise<ContactPage>;
}

export const CONTACT_PAGE_REPOSITORY = Symbol('CONTACT_PAGE_REPOSITORY');

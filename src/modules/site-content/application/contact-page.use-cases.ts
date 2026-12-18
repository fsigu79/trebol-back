import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import {
  MEDIA_STORAGE,
  type MediaStorage,
} from '../../../shared/application/ports/media-storage.port.js';
import { NotFoundError } from '../../../shared/domain/domain.error.js';
import {
  DEFAULT_CONTACT_PAGE,
  normalizeContactPageContent,
  type ContactPage,
  type ContactPageContent,
  type SalesPerson,
} from '../domain/contact-page.js';
import {
  CONTACT_PAGE_REPOSITORY,
  type ContactPageRepository,
} from '../domain/contact-page.repository.js';

export interface SalesPersonView {
  id: string;
  name: string;
  role: string;
  whatsapp: string;
  email: string;
  /** null = no photo uploaded: the site shows a placeholder. */
  photoUrl: string | null;
}

/** What trebol-web and the admin receive. */
export interface ContactPageView {
  banner: { title: string; subtitle: string; imageUrl: string | null };
  team: { title: string; subtitle: string; people: SalesPersonView[] };
  hours: { label: string; text: string };
  updatedAt: Date | null;
}

abstract class ContactPageUseCase {
  constructor(
    @Inject(CONTACT_PAGE_REPOSITORY) protected readonly pages: ContactPageRepository,
    @Inject(MEDIA_STORAGE) protected readonly media: MediaStorage,
  ) {}

  protected toView(page: ContactPage): ContactPageView {
    return {
      banner: {
        title: page.banner.title,
        subtitle: page.banner.subtitle,
        imageUrl: page.bannerImageKey ? this.media.url(page.bannerImageKey) : null,
      },
      team: {
        title: page.team.title,
        subtitle: page.team.subtitle,
        people: page.team.people.map((p) => ({
          id: p.id,
          name: p.name,
          role: p.role,
          whatsapp: p.whatsapp,
          email: p.email,
          photoUrl: p.photoKey ? this.media.url(p.photoKey) : null,
        })),
      },
      hours: { label: page.hours.label, text: page.hours.text },
      updatedAt: page.updatedAt,
    };
  }

  protected async current(): Promise<ContactPage> {
    return (await this.pages.find()) ?? structuredClone(DEFAULT_CONTACT_PAGE);
  }

  protected async deleteQuietly(key: string | null | undefined): Promise<void> {
    if (!key) return;
    await this.media.delete(key).catch(() => undefined);
  }

  /** Saves a new file into the page; if saving fails, deletes the file so it isn't orphaned. */
  protected async replaceFile(
    newKey: string,
    apply: (page: ContactPage) => { page: ContactPage; previousKey: string | null },
  ): Promise<ContactPageView> {
    let previousKey: string | null;
    let saved: ContactPage;
    try {
      const result = apply(await this.current());
      previousKey = result.previousKey;
      saved = await this.pages.save(result.page);
    } catch (error) {
      await this.deleteQuietly(newKey);
      throw error;
    }
    if (previousKey !== newKey) await this.deleteQuietly(previousKey);
    return this.toView(saved);
  }

  protected person(page: ContactPage, personId: string): SalesPerson {
    const person = page.team.people.find((p) => p.id === personId);
    if (!person) throw new NotFoundError('That person is no longer on the team');
    return person;
  }
}

/** Public (trebol-web) and admin: the page as published (or the default). */
@Injectable()
export class GetContactPageUseCase extends ContactPageUseCase {
  async execute(): Promise<ContactPageView> {
    return this.toView(await this.current());
  }
}

/**
 * Saves texts and the team. A person with a known id keeps their photo; one without an id
 * (or with an unknown one) is new and gets an id. The photos of removed people are deleted.
 */
@Injectable()
export class UpdateContactPageUseCase extends ContactPageUseCase {
  async execute(input: ContactPageContent): Promise<ContactPageView> {
    const content = normalizeContactPageContent(input);
    const page = await this.current();
    const previous = new Map(page.team.people.map((p) => [p.id, p]));
    const people: SalesPerson[] = content.team.people.map((p) => {
      const existing = p.id ? previous.get(p.id) : undefined;
      return {
        id: existing?.id ?? randomUUID(),
        name: p.name,
        role: p.role,
        whatsapp: p.whatsapp,
        email: p.email,
        photoKey: existing?.photoKey ?? null,
      };
    });
    const saved = await this.pages.save({
      banner: content.banner,
      team: { title: content.team.title, subtitle: content.team.subtitle, people },
      hours: content.hours,
      bannerImageKey: page.bannerImageKey,
    });
    const kept = new Set(people.map((p) => p.id));
    for (const removed of page.team.people.filter((p) => !kept.has(p.id))) {
      await this.deleteQuietly(removed.photoKey);
    }
    return this.toView(saved);
  }
}

@Injectable()
export class SetContactBannerImageUseCase extends ContactPageUseCase {
  /** `imageKey`: the file the HTTP adapter just saved. */
  execute(imageKey: string): Promise<ContactPageView> {
    return this.replaceFile(imageKey, (page) => ({
      previousKey: page.bannerImageKey,
      page: { ...page, bannerImageKey: imageKey },
    }));
  }
}

@Injectable()
export class RemoveContactBannerImageUseCase extends ContactPageUseCase {
  async execute(): Promise<ContactPageView> {
    const page = await this.current();
    const saved = await this.pages.save({ ...page, bannerImageKey: null });
    await this.deleteQuietly(page.bannerImageKey);
    return this.toView(saved);
  }
}

@Injectable()
export class SetSalesPersonPhotoUseCase extends ContactPageUseCase {
  /** `photoKey`: the file the HTTP adapter just saved. 404 (and the file is deleted) if the person isn't there. */
  execute(personId: string, photoKey: string): Promise<ContactPageView> {
    return this.replaceFile(photoKey, (page) => {
      const previousKey = this.person(page, personId).photoKey;
      return { previousKey, page: withPhoto(page, personId, photoKey) };
    });
  }
}

@Injectable()
export class RemoveSalesPersonPhotoUseCase extends ContactPageUseCase {
  async execute(personId: string): Promise<ContactPageView> {
    const page = await this.current();
    const previousKey = this.person(page, personId).photoKey;
    const saved = await this.pages.save(withPhoto(page, personId, null));
    await this.deleteQuietly(previousKey);
    return this.toView(saved);
  }
}

function withPhoto(page: ContactPage, personId: string, photoKey: string | null): ContactPage {
  return {
    ...page,
    team: {
      ...page.team,
      people: page.team.people.map((p) => (p.id === personId ? { ...p, photoKey } : p)),
    },
  };
}

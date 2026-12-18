import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq } from 'drizzle-orm';
import type { Database } from '../../../shared/infrastructure/database/database.js';
import { siteSections } from '../../../shared/infrastructure/database/schema.js';
import {
  CONTACT_PAGE_KEY,
  DEFAULT_CONTACT_PAGE,
  type ContactPage,
  type SalesPerson,
} from '../domain/contact-page.js';
import type { ContactPageRepository } from '../domain/contact-page.repository.js';

type StoredContactPage = Omit<ContactPage, 'updatedAt'>;

/** "Contact Us" as JSON in site_sections ('contact.page'). */
@Injectable()
export class DrizzleContactPageRepository implements ContactPageRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async find(): Promise<ContactPage | null> {
    const [row] = await this.db
      .select()
      .from(siteSections)
      .where(eq(siteSections.key, CONTACT_PAGE_KEY));
    if (!row) return null;
    const stored = row.content as Partial<StoredContactPage>;
    const d = DEFAULT_CONTACT_PAGE;
    return {
      banner: {
        title: stored.banner?.title ?? d.banner.title,
        subtitle: stored.banner?.subtitle ?? d.banner.subtitle,
      },
      team: {
        title: stored.team?.title ?? d.team.title,
        subtitle: stored.team?.subtitle ?? d.team.subtitle,
        people: Array.isArray(stored.team?.people)
          ? stored.team.people.map(toPerson)
          : d.team.people,
      },
      hours: {
        label: stored.hours?.label ?? d.hours.label,
        text: stored.hours?.text ?? d.hours.text,
      },
      bannerImageKey: stored.bannerImageKey ?? null,
      updatedAt: row.updatedAt,
    };
  }

  async save(page: StoredContactPage): Promise<ContactPage> {
    const content: StoredContactPage = {
      banner: { title: page.banner.title, subtitle: page.banner.subtitle },
      team: {
        title: page.team.title,
        subtitle: page.team.subtitle,
        people: page.team.people.map(toPerson),
      },
      hours: { label: page.hours.label, text: page.hours.text },
      bannerImageKey: page.bannerImageKey,
    };
    const updatedAt = new Date();
    await this.db
      .insert(siteSections)
      .values({ key: CONTACT_PAGE_KEY, content, updatedAt })
      .onConflictDoUpdate({ target: siteSections.key, set: { content, updatedAt } });
    return { ...content, updatedAt };
  }
}

function toPerson(person: SalesPerson): SalesPerson {
  return {
    id: person.id,
    name: person.name,
    role: person.role,
    whatsapp: person.whatsapp,
    email: person.email,
    photoKey: person.photoKey ?? null,
  };
}

import { BusinessRuleError } from '../../../shared/domain/domain.error.js';

/**
 * "Contact Us" page: banner (title, subtitle and image), the sales team
 * (each person with their photo) and the team's hours. Edited in the admin under "Contact Us".
 */
export interface SalesPersonContent {
  /** Assigned by the server; missing for a person added in this edit. */
  id?: string;
  name: string;
  role: string;
  /** As displayed: "+593 99 869 8662". */
  whatsapp: string;
  email: string;
}

export interface SalesPerson extends SalesPersonContent {
  id: string;
  /** null = no photo uploaded (the site shows a placeholder). */
  photoKey: string | null;
}

export interface ContactPageContent {
  banner: { title: string; subtitle: string };
  team: { title: string; subtitle: string; people: SalesPersonContent[] };
  hours: { label: string; text: string };
}

export interface ContactPage {
  banner: { title: string; subtitle: string };
  team: { title: string; subtitle: string; people: SalesPerson[] };
  hours: { label: string; text: string };
  /** null = no custom banner image (the site uses its default). */
  bannerImageKey: string | null;
  /** null = never edited: it's the default content. */
  updatedAt: Date | null;
}

export const CONTACT_PAGE_KEY = 'contact.page';

export const MAX_SALES_PEOPLE = 6;

export const CONTACT_LIMITS = {
  bannerTitle: 80,
  bannerSubtitle: 300,
  teamTitle: 120,
  teamSubtitle: 300,
  name: 80,
  role: 80,
  whatsapp: 30,
  email: 254,
  hoursLabel: 60,
  hoursText: 200,
} as const;

/** Fixed ids of the two people in the default content, so a photo can be uploaded before the first edit. */
export const DEFAULT_SALES_PEOPLE_IDS = {
  juana: '5b2f7c1e-0d4a-4c3e-9a51-1f6e2c8b0a01',
  thais: '5b2f7c1e-0d4a-4c3e-9a51-1f6e2c8b0a02',
} as const;

/** What the site shows today: returned until it is edited. */
export const DEFAULT_CONTACT_PAGE: ContactPage = {
  banner: {
    title: 'Contact Us',
    subtitle: 'Talk to our sales team about quotes, products and how to start importing.',
  },
  team: {
    title: 'Our Sales Team',
    subtitle: 'Prefer to talk directly? Reach our team by WhatsApp or email.',
    people: [
      {
        id: DEFAULT_SALES_PEOPLE_IDS.juana,
        name: 'Juana Cabrera',
        role: 'Head of Sales',
        whatsapp: '+593 99 869 8662',
        email: 'ventas@trebolroses.com',
        photoKey: null,
      },
      {
        id: DEFAULT_SALES_PEOPLE_IDS.thais,
        name: 'Thais Espinosa',
        role: 'Sales Assistant',
        whatsapp: '+593 98 382 8738',
        email: 'ventas@trebolroses.com',
        photoKey: null,
      },
    ],
  },
  hours: {
    label: 'Sales Team Hours:',
    text: 'Monday to Saturday, 7:30 AM – 4:30 PM Ecuador Time (UTC−5)',
  },
  bannerImageKey: null,
  updatedAt: null,
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** Digits, spaces, +, -, ( and ); at least 7 digits so the WhatsApp link works. */
const PHONE = /^\+?[\d\s()-]+$/;

export function isValidWhatsapp(phone: string): boolean {
  return PHONE.test(phone) && phone.replace(/\D/g, '').length >= 7;
}

export function normalizeContactPageContent(input: ContactPageContent): ContactPageContent {
  const bannerTitle = input.banner.title.trim();
  const bannerSubtitle = input.banner.subtitle.trim();
  const teamTitle = input.team.title.trim();
  const teamSubtitle = input.team.subtitle.trim();
  const hoursLabel = input.hours.label.trim();
  const hoursText = input.hours.text.trim();
  if (!bannerTitle) throw new BusinessRuleError('Banner title is required');
  if (!teamTitle) throw new BusinessRuleError('Team title is required');
  if (input.team.people.length === 0) {
    throw new BusinessRuleError('Add at least one person to the team');
  }
  if (input.team.people.length > MAX_SALES_PEOPLE) {
    throw new BusinessRuleError(`The team allows up to ${MAX_SALES_PEOPLE} people`);
  }
  const seen = new Set<string>();
  const people = input.team.people.map((person, i) => {
    const name = person.name.trim();
    const role = person.role.trim();
    const whatsapp = person.whatsapp.trim();
    const email = person.email.trim().toLowerCase();
    if (!name || !role || !whatsapp || !email) {
      throw new BusinessRuleError(`Person ${i + 1} needs a name, role, WhatsApp and email`);
    }
    if (!isValidWhatsapp(whatsapp)) {
      throw new BusinessRuleError(`Person ${i + 1}: the WhatsApp number is not valid`);
    }
    if (!EMAIL.test(email)) {
      throw new BusinessRuleError(`Person ${i + 1}: the email is not valid`);
    }
    if (person.id !== undefined) {
      if (seen.has(person.id)) throw new BusinessRuleError('The same person appears twice');
      seen.add(person.id);
    }
    return { ...(person.id === undefined ? {} : { id: person.id }), name, role, whatsapp, email };
  });
  return {
    banner: { title: bannerTitle, subtitle: bannerSubtitle },
    team: { title: teamTitle, subtitle: teamSubtitle, people },
    hours: { label: hoursLabel, text: hoursText },
  };
}

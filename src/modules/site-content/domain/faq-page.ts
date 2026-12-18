import { BusinessRuleError } from '../../../shared/domain/domain.error.js';

/**
 * "Frequently Asked Questions" page (/faq): banner, questions grouped by topic and the closing call.
 * Edited in the admin under "FAQ". The closing button always goes to the Contact page.
 */
export interface FaqItem {
  question: string;
  /** Plain text. */
  answer: string;
}

export interface FaqSection {
  title: string;
  items: FaqItem[];
}

export interface FaqPageContent {
  banner: { title: string; subtitle: string };
  sections: FaqSection[];
  closing: { title: string; text: string; ctaLabel: string };
}

export interface FaqPage extends FaqPageContent {
  /** Storage key of the banner image; null = the site uses its default. */
  bannerImage: string | null;
  /** null = never edited: it's the default content. */
  updatedAt: Date | null;
}

export const FAQ_PAGE_KEY = 'faq.page';

export const FAQ_LIMITS = {
  maxSections: 8,
  maxQuestions: 20,
  bannerTitle: 80,
  bannerSubtitle: 300,
  title: 120,
  question: 200,
  answer: 2000,
  text: 1000,
  label: 40,
} as const;

/** What the site shows today: returned until it is edited. */
export const DEFAULT_FAQ_PAGE: FaqPage = {
  banner: {
    title: 'Frequently Asked Questions',
    subtitle: 'Answers about our farm, products, orders, payment and shipping.',
  },
  sections: [
    {
      title: 'Our Farm and Products',
      items: [
        {
          question: 'Where is the Trébol Roses farm located?',
          answer:
            "Trébol Roses' farm is located in a valley 40 km north of Cuenca, in southern Ecuador, at 3,000 meters (about 9,800 ft) above sea level. The valley offers fertile soil, no wind, twelve hours of natural light and Andean spring water throughout the year. These conditions help produce roses with large heads, long stems and vibrant colors, with year-round production.",
        },
        {
          question: 'What does Trébol Roses grow?',
          answer:
            'Trébol Roses grows fresh-cut roses, tinted roses, bouquets, and a selection of flowers and greenery, all on its own farm in Ecuador. Because every product is grown in one place, the same quality criteria apply to your entire order. You can browse each line in our Products section or download our catalogs.',
        },
        {
          question: 'What stem lengths and box types do you offer?',
          answer:
            'Our fresh-cut roses are available in stem lengths from 40 to 70 cm, depending on the variety. We pack in quarter boxes (QB) and half boxes (HB). Stems per bunch and bunches per box vary by product and are listed on each product page.',
        },
        {
          question: 'How long do your roses last in the vase?',
          answer:
            'With proper care, our roses can last up to 15 days in the vase. Vase life also depends on how flowers are handled after they leave the farm, so keeping the cold chain and hydrating stems on arrival helps them last longer.',
        },
        {
          question: 'What certifications does Trébol Roses have?',
          answer:
            "Trébol Roses is Flor Ecuador and BASC certified. Flor Ecuador is a socio-environmental certification verified by third parties, covering good agricultural practices, responsible resource use, labor rights, and health and safety. BASC certifies secure export processes, which supports importers' supply chain security reviews such as U.S. CTPAT. We are also affiliated with Expoflores, Ecuador's association of flower growers and exporters.",
        },
        {
          question: 'Which countries does Trébol Roses export to?',
          answer:
            'Trébol Roses exports to importers, distributors and wholesalers across the Americas, Europe and Asia. Australia is the one market we do not currently serve. Our sales team can confirm the details for your country.',
        },
      ],
    },
    {
      title: 'Quotes and Orders',
      items: [
        {
          question: 'How do I request a quote?',
          answer:
            'Add the products you need to your quote list and submit the form, or contact our sales team by email or WhatsApp. We aim to respond within one business day. Prices are not listed on our website, as our sales team prepares each quote for the products you select.',
        },
        {
          question: 'How do I become a Trébol Roses customer?',
          answer:
            'Share your details through our contact form, or reach our sales team by email or WhatsApp. We will send you our application form and, once we review it, set up your account, including credit terms if applicable. If you are new to importing, our How to Buy page explains each step.',
        },
        {
          question: 'Is there a minimum order?',
          answer:
            'Trébol Roses has no minimum order at the farm. However, freight forwarders usually require at least 100 kg of cargo to offer a competitive freight rate, so it is worth considering when planning your order.',
        },
        {
          question: 'Do I need to be a registered importer?',
          answer:
            'Yes. You need to be registered as an importer in your country before placing an order. If you are new to importing, our sales team can share the contacts of freight forwarders who will explain the documents and steps your market requires.',
        },
        {
          question: 'Do you offer standing orders?',
          answer:
            "Yes. Trébol Roses offers year-round standing orders, giving you a consistent supply of the same products on a regular schedule. Standing orders usually start after Valentine's Day and run through the rest of the year.",
        },
        {
          question: "When should I book flowers for Valentine's Day and Mother's Day?",
          answer:
            "Prebooks for Valentine's Day open in October of the previous year, and prebooks for Mother's Day open after February 14. Booking early helps secure the varieties and volumes you need for these high-demand dates.",
        },
      ],
    },
    {
      title: 'Payment',
      items: [
        { question: 'What payment methods do you accept?', answer: 'Trébol Roses accepts payment by ACH and wire transfer.' },
        {
          question: 'Do you offer credit terms?',
          answer: 'Yes. Credit terms are available and are approved after we review your customer application form.',
        },
      ],
    },
    {
      title: 'Shipping and Logistics',
      items: [
        {
          question: 'How are your flowers shipped?',
          answer:
            'After harvest, our flowers are hydrated, packed in boxes and transported in refrigerated trucks from our farm to Quito. There, we deliver them to the freight forwarder of your choice, who handles transportation to your destination by air or sea.',
        },
        {
          question: 'What Incoterms do you offer?',
          answer:
            'Trébol Roses works FOB Quito. We deliver your cargo to your freight forwarder in Quito, and from that point the forwarder handles transportation to your destination.',
        },
        {
          question: 'Do you arrange transportation?',
          answer:
            "No. Transportation is arranged directly between you and your freight forwarder. If you don't have one yet, our sales team can share the contacts of freight forwarders we work with.",
        },
        {
          question: 'Can I ship by air or by sea?',
          answer:
            'Yes, both options are available. In both cases, we deliver your cargo to your freight forwarder in Quito; sea freight is usually consolidated in Quito and then moved to the port of Guayaquil. Your freight forwarder can compare rates for your destination and help you choose the best option.',
        },
        {
          question: 'What documents do I need to import flowers from Ecuador?',
          answer:
            'Import requirements vary by country. Your freight forwarder can explain in detail the documents your market requires for flowers from Ecuador.',
        },
      ],
    },
  ],
  closing: { title: 'Still have questions?', text: 'Our sales team is here to help.', ctaLabel: 'Contact Sales' },
  bannerImage: null,
  updatedAt: null,
};

function required(value: string, message: string): string {
  const trimmed = value.trim();
  if (!trimmed) throw new BusinessRuleError(message);
  return trimmed;
}

/** Same comparison the site uses for its ids: case, accents and punctuation don't count. */
const sameText = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '');

/** Trims everything and checks what the schema can't: counts and repeated titles or questions. */
export function normalizeFaqPageContent(c: FaqPageContent): FaqPageContent {
  const L = FAQ_LIMITS;
  if (c.sections.length < 1 || c.sections.length > L.maxSections) {
    throw new BusinessRuleError(`The page allows 1 to ${L.maxSections} sections`);
  }
  const sections = c.sections.map((section, s) => {
    if (section.items.length < 1 || section.items.length > L.maxQuestions) {
      throw new BusinessRuleError(`Section ${s + 1} allows 1 to ${L.maxQuestions} questions`);
    }
    return {
      title: required(section.title, `Section ${s + 1} needs a title`),
      items: section.items.map((item, i) => ({
        question: required(item.question, `Question ${i + 1} of section ${s + 1} is empty`),
        answer: required(item.answer, `Question ${i + 1} of section ${s + 1} needs an answer`),
      })),
    };
  });
  // Each title and question becomes an id in the page: they can't repeat.
  const seen = new Set<string>();
  for (const text of sections.flatMap((s) => [s.title, ...s.items.map((i) => i.question)])) {
    const key = sameText(text);
    if (seen.has(key)) throw new BusinessRuleError(`"${text}" is repeated: each section title and question must be unique`);
    seen.add(key);
  }
  return {
    banner: { title: required(c.banner.title, 'Banner title is required'), subtitle: c.banner.subtitle.trim() },
    sections,
    closing: {
      title: required(c.closing.title, 'Closing title is required'),
      text: c.closing.text.trim(),
      ctaLabel: required(c.closing.ctaLabel, 'The button needs a text'),
    },
  };
}

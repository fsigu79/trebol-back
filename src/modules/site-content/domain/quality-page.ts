import { BusinessRuleError } from '../../../shared/domain/domain.error.js';

/**
 * "Our Quality Standards" page: banner, grading table, daily control, the path from field to Quito,
 * cold chain, traceability, certifications and the closing call. Edited in the admin under "Quality".
 * The certification logos and the closing buttons are fixed in the site.
 */
export interface QualityText {
  title: string;
  text: string;
}

/** Icons of the "From Field to Quito" steps (Phosphor names, closed set). */
export const QUALITY_STEP_ICONS = ['scissors', 'drop', 'cube', 'thermometer-cold'] as const;
export type QualityStepIcon = (typeof QUALITY_STEP_ICONS)[number];

export interface QualityPageContent {
  banner: { title: string; subtitle: string };
  grading: {
    title: string;
    intro: string;
    headers: [string, string];
    rows: { parameter: string; standard: string }[];
    note: string;
  };
  dailyControl: { items: QualityText[]; imageAlt: string };
  path: { title: string; text: string; steps: (QualityText & { icon: QualityStepIcon })[] };
  coldChain: { title: string; text: string; measures: string[] };
  traceability: { title: string; intro: string; points: string[]; outro: string; imageAlt: string };
  /** Always 2 (Flor Ecuador and BASC): their logos are fixed in the site. */
  certifications: {
    title: string;
    items: { name: string; text: string }[];
    affiliation: { before: string; name: string; after: string };
  };
  closing: QualityText;
}

export const QUALITY_IMAGE_SLOTS = ['banner', 'daily-control', 'traceability'] as const;
export type QualityImageSlot = (typeof QUALITY_IMAGE_SLOTS)[number];

export function isQualityImageSlot(value: string): value is QualityImageSlot {
  return (QUALITY_IMAGE_SLOTS as readonly string[]).includes(value);
}

export interface QualityPage extends QualityPageContent {
  /** null = no custom image (the site uses its default). */
  images: Record<QualityImageSlot, string | null>;
  /** null = never edited: it's the default content. */
  updatedAt: Date | null;
}

export const QUALITY_PAGE_KEY = 'quality.page';

export const QUALITY_LIMITS = {
  maxGradingRows: 8,
  maxDailyItems: 3,
  maxSteps: 5,
  maxMeasures: 6,
  maxPoints: 8,
  certifications: 2,
  bannerTitle: 80,
  bannerSubtitle: 300,
  title: 120,
  text: 1000,
  short: 200,
  header: 40,
  cell: 120,
  alt: 200,
} as const;

/** What the site shows today: returned until it is edited. */
export const DEFAULT_QUALITY_PAGE: QualityPage = {
  banner: {
    title: 'Our Quality Standards',
    subtitle: 'How we grade, monitor and protect the quality of every stem.',
  },
  grading: {
    title: 'How We Grade Every Rose',
    intro:
      "We don't measure a rose's bud in isolation. Each stem is graded by the balance between its length, its thickness and the size of its bud, so every rose looks proportionate and holds its head upright.",
    headers: ['Parameter', 'Trébol Roses Standard'],
    rows: [
      { parameter: 'Bud height, 40–50 cm stems (16–20 in)', standard: '4.3–4.5 cm (1.7–1.8 in)' },
      { parameter: 'Bud height, 60–70 cm stems (24–28 in)', standard: '5.0–5.7 cm (2.0–2.2 in)' },
      { parameter: 'Bud diameter at packing', standard: '4.5–6.0 cm (1.8–2.4 in), depending on the variety' },
      { parameter: 'Stem thickness', standard: '8–12 mm (0.3–0.5 in)' },
    ],
    note: 'Bud height is measured from the base of the calyx to the tip of the closed petals. When a bud is large but its stem is too thin, the rose bends at the neck and is not exported.',
  },
  dailyControl: {
    items: [
      {
        title: 'Checked Every Day',
        text: 'Our quality supervision team reviews classification every day, opening bunches at random to verify that each one meets these specifications.',
      },
      {
        title: 'Early Disease Detection',
        text: 'We monitor our greenhouses with Scarab Precision, a scouting system that maps pests and diseases across the farm. It helps us detect possible problems early and act before they affect the crop.',
      },
    ],
    imageAlt: 'A member of our quality team inspecting a red rose in the field',
  },
  path: {
    title: 'From Field to Quito',
    text: 'Every shipment follows the same path, designed to protect freshness:',
    steps: [
      { icon: 'scissors', title: 'Harvest', text: 'Flowers are cut in the field and taken to post-harvest.' },
      { icon: 'drop', title: 'Hydration', text: 'Stems are hydrated to preserve freshness and vase life.' },
      { icon: 'cube', title: 'Packing', text: "Flowers are packed in boxes according to each order's specifications." },
      {
        icon: 'thermometer-cold',
        title: 'Cold Transport',
        text: 'Refrigerated trucks take the boxes to Quito, where we hand them over to your freight forwarder.',
      },
    ],
  },
  coldChain: {
    title: 'Protecting the Cold Chain',
    text: 'Keeping flowers cold from the farm to the freight forwarder is essential for vase life. To protect it, we:',
    measures: [
      'Record the temperature of the refrigerated truck that carries your flowers.',
      "Monitor the truck's entire route to Quito.",
      'Record the temperature on delivery to the freight forwarder.',
      "Place a data logger at random in one of each customer's boxes to track temperature to its final destination.",
    ],
  },
  traceability: {
    title: 'Every Bunch Is Traceable',
    intro: 'Each bunch we export carries a barcode that records its history:',
    points: ['Cutting date', 'Greenhouse of origin', 'The team members who graded and bunched it', 'Packing date'],
    outro: 'If a question comes up about a shipment, we can trace it back to its source.',
    imageAlt: 'Roses being bunched and wrapped in our post-harvest area',
  },
  certifications: {
    title: 'Certified Practices',
    items: [
      {
        name: 'Flor Ecuador',
        text: 'A socio-environmental certification audited by third parties. It verifies our agricultural practices, our responsible use of resources and the working conditions of our team, including labor rights, health and safety.',
      },
      {
        name: 'BASC',
        text: 'The Business Alliance for Secure Commerce certifies the security controls in our production, packing and loading processes, which help prevent cargo from being contaminated with illicit substances. For importers, it supports supply chain security programs such as U.S. CTPAT.',
      },
    ],
    affiliation: {
      before: 'We are also affiliated with',
      name: 'Expoflores',
      after: ", the association of Ecuador's flower growers and exporters.",
    },
  },
  closing: {
    title: 'Questions About Our Standards?',
    text: 'Our sales team can share more details about how we grade and ship your flowers.',
  },
  images: { banner: null, 'daily-control': null, traceability: null },
  updatedAt: null,
};

function required(value: string, message: string): string {
  const trimmed = value.trim();
  if (!trimmed) throw new BusinessRuleError(message);
  return trimmed;
}

function count(list: unknown[], min: number, max: number, what: string): void {
  if (list.length < min || list.length > max) {
    throw new BusinessRuleError(
      min === max ? `The page needs exactly ${min} ${what}` : `The page allows ${min} to ${max} ${what}`,
    );
  }
}

const text = (t: QualityText, what: string): QualityText => ({
  title: required(t.title, `${what} needs a title`),
  text: required(t.text, `${what} needs a text`),
});

export function normalizeQualityPageContent(c: QualityPageContent): QualityPageContent {
  const L = QUALITY_LIMITS;
  count(c.grading.rows, 1, L.maxGradingRows, 'table rows');
  count(c.dailyControl.items, 1, L.maxDailyItems, 'daily control blocks');
  count(c.path.steps, 1, L.maxSteps, 'steps');
  count(c.coldChain.measures, 1, L.maxMeasures, 'cold chain measures');
  count(c.traceability.points, 1, L.maxPoints, 'traceability points');
  count(c.certifications.items, L.certifications, L.certifications, 'certifications');
  for (const step of c.path.steps) {
    if (!(QUALITY_STEP_ICONS as readonly string[]).includes(step.icon)) {
      throw new BusinessRuleError(`Unknown step icon "${step.icon}"`);
    }
  }
  return {
    banner: { title: required(c.banner.title, 'Banner title is required'), subtitle: c.banner.subtitle.trim() },
    grading: {
      title: required(c.grading.title, 'Grading title is required'),
      intro: c.grading.intro.trim(),
      headers: [
        required(c.grading.headers[0], 'Both table headers are required'),
        required(c.grading.headers[1], 'Both table headers are required'),
      ],
      rows: c.grading.rows.map((r, i) => ({
        parameter: required(r.parameter, `Table row ${i + 1} needs a parameter`),
        standard: required(r.standard, `Table row ${i + 1} needs a standard`),
      })),
      note: c.grading.note.trim(),
    },
    dailyControl: {
      items: c.dailyControl.items.map((t, i) => text(t, `Daily control block ${i + 1}`)),
      imageAlt: c.dailyControl.imageAlt.trim(),
    },
    path: {
      title: required(c.path.title, 'Path title is required'),
      text: c.path.text.trim(),
      steps: c.path.steps.map((s, i) => ({ icon: s.icon, ...text(s, `Step ${i + 1}`) })),
    },
    coldChain: {
      title: required(c.coldChain.title, 'Cold chain title is required'),
      text: c.coldChain.text.trim(),
      measures: c.coldChain.measures.map((m, i) => required(m, `Cold chain measure ${i + 1} is empty`)),
    },
    traceability: {
      title: required(c.traceability.title, 'Traceability title is required'),
      intro: c.traceability.intro.trim(),
      points: c.traceability.points.map((p, i) => required(p, `Traceability point ${i + 1} is empty`)),
      outro: c.traceability.outro.trim(),
      imageAlt: c.traceability.imageAlt.trim(),
    },
    certifications: {
      title: required(c.certifications.title, 'Certifications title is required'),
      items: c.certifications.items.map((item, i) => ({
        name: required(item.name, `Certification ${i + 1} needs a name`),
        text: required(item.text, `Certification ${i + 1} needs a text`),
      })),
      affiliation: {
        before: c.certifications.affiliation.before.trim(),
        name: c.certifications.affiliation.name.trim(),
        after: c.certifications.affiliation.after.trim(),
      },
    },
    closing: {
      title: required(c.closing.title, 'Closing title is required'),
      text: c.closing.text.trim(),
    },
  };
}

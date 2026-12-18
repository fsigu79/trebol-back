import { BusinessRuleError } from '../../../shared/domain/domain.error.js';

/**
 * "Our Farm" page: banner, stats, story (with "Where our flowers grow"), the three pillars,
 * "What makes us different", videos and the closing call. Edited in the admin under "Our Farm".
 * The closing buttons and the pillar link to the Quality page are fixed in the site.
 */
export interface FarmText {
  title: string;
  text: string;
}

export interface FarmVideoContent {
  /** Assigned by the server; missing for a video added in this edit. */
  id?: string;
  title: string;
  /** http(s) link (YouTube or other). */
  url: string;
}

export interface FarmVideo extends FarmVideoContent {
  id: string;
  /** null = no thumbnail uploaded (the site shows a dark box with the play icon). */
  thumbnailKey: string | null;
}

export interface FarmPageContent {
  banner: { title: string; subtitle: string };
  stats: { value: string; label: string }[];
  story: {
    title: string;
    text: string;
    growing: { title: string; intro: string; points: { label: string; text: string }[] };
  };
  /** Always 3: Responsible Practices, Our Mission, Our Purpose. */
  pillars: FarmText[];
  difference: { title: string; intro: string; items: FarmText[] };
  videos: {
    title: string;
    text: string;
    channel: { label: string; url: string };
    items: FarmVideoContent[];
  };
  closing: FarmText;
}

/** The page's fixed images; each one null = no custom image (the site uses its default). */
export const FARM_IMAGE_SLOTS = ['banner', 'story-main', 'story-detail', 'difference'] as const;
export type FarmImageSlot = (typeof FARM_IMAGE_SLOTS)[number];
export type FarmImages = Record<FarmImageSlot, string | null>;

export function isFarmImageSlot(value: string): value is FarmImageSlot {
  return (FARM_IMAGE_SLOTS as readonly string[]).includes(value);
}

export interface FarmPage extends Omit<FarmPageContent, 'videos'> {
  videos: Omit<FarmPageContent['videos'], 'items'> & { items: FarmVideo[] };
  images: FarmImages;
  /** null = never edited: it's the default content. */
  updatedAt: Date | null;
}

export const FARM_PAGE_KEY = 'farm.page';

export const FARM_LIMITS = {
  maxStats: 4,
  maxGrowingPoints: 8,
  pillars: 3,
  maxDifferenceItems: 5,
  maxVideos: 3,
  bannerTitle: 80,
  bannerSubtitle: 300,
  statValue: 20,
  statLabel: 60,
  title: 120,
  text: 1500,
  shortText: 600,
  pointLabel: 60,
  pointText: 300,
  linkLabel: 40,
  url: 500,
} as const;

/** Fixed ids of the default videos, so a thumbnail can be uploaded before the first edit. */
export const DEFAULT_FARM_VIDEO_IDS = [
  '8c1d2e3f-4a5b-4c6d-8e7f-0a1b2c3d4e01',
  '8c1d2e3f-4a5b-4c6d-8e7f-0a1b2c3d4e02',
  '8c1d2e3f-4a5b-4c6d-8e7f-0a1b2c3d4e03',
] as const;

const CHANNEL = 'https://www.youtube.com/results?search_query=Trebol+Roses+Ecuador';

/** What the site shows today: returned until it is edited. */
export const DEFAULT_FARM_PAGE: FarmPage = {
  banner: {
    title: 'Our Farm',
    subtitle: 'Ecuadorian roses, flowers and greenery, grown on our own land since 1997.',
  },
  stats: [
    { value: '1997', label: 'Founded in February' },
    { value: '12 ha', label: 'Of production' },
    { value: '3.000 m', label: 'Above sea level' },
    { value: '40 km', label: 'North of Cuenca, Ecuador' },
  ],
  story: {
    title: 'A Family Farm in the Andes',
    text: 'Trébol Roses is a family farm, founded in February 1997 on Andean land the family has held for generations. From the start, we specialized in growing roses for the wholesale trade, and over time we added tinted roses, bouquets, and a selection of flowers and greenery. Today, our 12 hectares of production supply importers, distributors and wholesalers across the Americas, Europe and Asia, with a team that knows every stage of the process, from the field to the box.',
    growing: {
      title: 'Where Our Flowers Grow',
      intro:
        'At 3,000 meters above sea level, our valley offers conditions that support quality flowers and year-round production:',
      points: [
        { label: 'High Altitude', text: '3,000 meters (about 9,800 ft), which helps produce large heads, long stems and vibrant colors.' },
        { label: 'Equatorial Light', text: 'Twelve hours of natural light every day, throughout the year.' },
        { label: 'Fertile Soil', text: "The valley's soil supports healthy, consistent plant growth." },
        { label: 'Sheltered From Wind', text: "The valley's natural protection from wind helps protect stems and petals." },
        { label: 'Andean Spring Water', text: 'Our crops are irrigated with water from Andean springs.' },
      ],
    },
  },
  pillars: [
    {
      title: 'Responsible Practices',
      text: 'Our farm is Flor Ecuador certified, a socio-environmental certification verified by third parties that covers how we grow and how we care for our team.',
    },
    {
      title: 'Our Mission',
      text: 'Grow and supply Ecuadorian roses, flowers and greenery with consistent quality, giving importers, distributors and wholesalers a clear and reliable source for their business.',
    },
    {
      title: 'Our Purpose',
      text: 'Build lasting relationships with our customers and our team, grounded in transparency, consistency and the knowledge that comes from growing every product ourselves.',
    },
  ],
  difference: {
    title: 'What makes us different',
    intro:
      'Working with Trébol Roses means working directly with the farm that grows your flowers. Here is what that means for your business:',
    items: [
      {
        title: 'Everything Grown on One Farm',
        text: 'Every rose, flower and greenery we offer is grown on our own land, so your entire order follows the same quality criteria, from the field to the box. One supplier, one standard.',
      },
      {
        title: 'Year-Round Programs',
        text: 'Our location on the equator gives us steady production all year, so we can plan standing orders and seasonal programs with you, including peak dates like Valentine’s Day and Mother’s Day.',
      },
      {
        title: 'Support for Every Importer',
        text: 'Whether you already import from Ecuador or are just starting, our sales team guides you through quotes, documents and logistics, and connects you with trusted freight forwarders.',
      },
    ],
  },
  videos: {
    title: 'See Our Farm',
    text: 'A closer look at how our flowers are grown and packed.',
    channel: { label: 'Visit Our YouTube Channel', url: CHANNEL },
    items: [
      { id: DEFAULT_FARM_VIDEO_IDS[0], title: 'Inside our greenhouses', url: CHANNEL, thumbnailKey: null },
      { id: DEFAULT_FARM_VIDEO_IDS[1], title: 'Harvesting our roses', url: CHANNEL, thumbnailKey: null },
      { id: DEFAULT_FARM_VIDEO_IDS[2], title: 'Our valley in the Andes', url: CHANNEL, thumbnailKey: null },
    ],
  },
  closing: {
    title: 'Start Working With Our Farm',
    text: 'Share the products you need, and our sales team will get back to you within one business day.',
  },
  images: { banner: null, 'story-main': null, 'story-detail': null, difference: null },
  updatedAt: null,
};

/** Only http(s) links: the site opens them in a new tab. */
export function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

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

export function normalizeFarmPageContent(input: FarmPageContent): FarmPageContent {
  const L = FARM_LIMITS;
  count(input.stats, 1, L.maxStats, 'stats');
  count(input.story.growing.points, 1, L.maxGrowingPoints, 'growing points');
  count(input.pillars, L.pillars, L.pillars, 'pillars');
  count(input.difference.items, 1, L.maxDifferenceItems, 'items in "What makes us different"');
  count(input.videos.items, 1, L.maxVideos, 'videos');

  const channelUrl = required(input.videos.channel.url, 'Channel link is required');
  if (!isHttpUrl(channelUrl)) throw new BusinessRuleError('The channel link must start with http:// or https://');

  const seen = new Set<string>();
  const videos = input.videos.items.map((video, i) => {
    const title = required(video.title, `Video ${i + 1} needs a title`);
    const url = required(video.url, `Video ${i + 1} needs a link`);
    if (!isHttpUrl(url)) throw new BusinessRuleError(`Video ${i + 1}: the link must start with http:// or https://`);
    if (video.id !== undefined) {
      if (seen.has(video.id)) throw new BusinessRuleError('The same video appears twice');
      seen.add(video.id);
    }
    return { ...(video.id === undefined ? {} : { id: video.id }), title, url };
  });

  return {
    banner: {
      title: required(input.banner.title, 'Banner title is required'),
      subtitle: input.banner.subtitle.trim(),
    },
    stats: input.stats.map((s, i) => ({
      value: required(s.value, `Stat ${i + 1} needs a value`),
      label: required(s.label, `Stat ${i + 1} needs a label`),
    })),
    story: {
      title: required(input.story.title, 'Story title is required'),
      text: required(input.story.text, 'Story text is required'),
      growing: {
        title: required(input.story.growing.title, '"Where our flowers grow" title is required'),
        intro: input.story.growing.intro.trim(),
        points: input.story.growing.points.map((p, i) => ({
          label: required(p.label, `Growing point ${i + 1} needs a label`),
          text: required(p.text, `Growing point ${i + 1} needs a text`),
        })),
      },
    },
    pillars: input.pillars.map((p, i) => ({
      title: required(p.title, `Pillar ${i + 1} needs a title`),
      text: required(p.text, `Pillar ${i + 1} needs a text`),
    })),
    difference: {
      title: required(input.difference.title, '"What makes us different" title is required'),
      intro: input.difference.intro.trim(),
      items: input.difference.items.map((item, i) => ({
        title: required(item.title, `Item ${i + 1} needs a title`),
        text: required(item.text, `Item ${i + 1} needs a text`),
      })),
    },
    videos: {
      title: required(input.videos.title, 'Videos title is required'),
      text: input.videos.text.trim(),
      channel: { label: required(input.videos.channel.label, 'Channel button text is required'), url: channelUrl },
      items: videos,
    },
    closing: {
      title: required(input.closing.title, 'Closing title is required'),
      text: input.closing.text.trim(),
    },
  };
}

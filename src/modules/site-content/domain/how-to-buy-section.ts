import { BusinessRuleError } from '../../../shared/domain/domain.error.js';
import { assertSafeHref } from './safe-href.js';

/**
 * Sección "How to buy" del home: título, texto, imagen, botón y los caminos para comprar
 * (título y texto de cada uno). Se edita desde el admin en "Home › How to buy".
 */
export interface HowToBuyPath {
  title: string;
  text: string;
}

export interface HowToBuyContent {
  title: string;
  text: string;
  cta: { label: string; href: string };
  /** En orden; el sitio los muestra en dos columnas. */
  items: HowToBuyPath[];
}

export interface HowToBuySection extends HowToBuyContent {
  /** null = sin imagen propia (el sitio usa la suya por defecto). */
  imageKey: string | null;
  /** null = nunca se editó: es el contenido por defecto. */
  updatedAt: Date | null;
}

export const HOW_TO_BUY_SECTION_KEY = 'home.how-to-buy';

export const MAX_HOW_TO_BUY_PATHS = 4;

export const HOW_TO_BUY_LIMITS = {
  title: 120,
  text: 600,
  ctaLabel: 40,
  ctaHref: 500,
  pathTitle: 80,
  pathText: 400,
} as const;

/** Lo que el sitio muestra hoy: es lo que se devuelve hasta que se edite. */
export const DEFAULT_HOW_TO_BUY: HowToBuySection = {
  title: 'Two Paths to Your First Order',
  text: 'Whether you already import from Ecuador or are new to importing, our sales team will guide you through the next steps.',
  cta: { label: 'See How It Works', href: '#how-to-buy' },
  items: [
    {
      title: 'I Already Import From Ecuador',
      text: 'Share your details and our sales team will get in touch.',
    },
    {
      title: "I'm New to Importing",
      text: "Register as an importer in your country. We'll connect you with freight forwarders who can guide you on documents and transport.",
    },
  ],
  imageKey: null,
  updatedAt: null,
};

export function normalizeHowToBuyContent(input: HowToBuyContent): HowToBuyContent {
  const title = input.title.trim();
  const text = input.text.trim();
  const label = input.cta.label.trim();
  const href = input.cta.href.trim();
  if (!title) throw new BusinessRuleError('El título es obligatorio');
  if (!text) throw new BusinessRuleError('El texto es obligatorio');
  if (!label) throw new BusinessRuleError('El texto del botón es obligatorio');
  assertSafeHref(href, 'Botón');
  if (input.items.length === 0) {
    throw new BusinessRuleError('Agrega al menos un camino');
  }
  if (input.items.length > MAX_HOW_TO_BUY_PATHS) {
    throw new BusinessRuleError(`La sección admite hasta ${MAX_HOW_TO_BUY_PATHS} caminos`);
  }
  const items = input.items.map((item, i) => {
    const pathTitle = item.title.trim();
    const pathText = item.text.trim();
    if (!pathTitle || !pathText) {
      throw new BusinessRuleError(`El camino ${i + 1} necesita título y texto`);
    }
    return { title: pathTitle, text: pathText };
  });
  return { title, text, cta: { label, href }, items };
}

import { BusinessRuleError } from '../../../shared/domain/domain.error.js';
import { assertSafeHref } from './safe-href.js';

/**
 * Sección "Our Origin" del home: etiqueta, título, texto, un botón y una imagen.
 * Es una sola; se edita desde el admin en "Home › Our Origin".
 */
export interface OriginContent {
  /** Texto pequeño sobre el título, p. ej. "Our Origin". */
  eyebrow: string;
  title: string;
  text: string;
  cta: { label: string; href: string };
}

export interface OriginSection extends OriginContent {
  /** null = sin imagen propia (el sitio usa la suya por defecto). */
  imageKey: string | null;
  /** null = nunca se editó: es el contenido por defecto. */
  updatedAt: Date | null;
}

export const ORIGIN_SECTION_KEY = 'home.origin';

export const ORIGIN_LIMITS = { eyebrow: 40, title: 120, text: 600, ctaLabel: 40, ctaHref: 500 } as const;

/** Lo que el sitio muestra hoy: es lo que se devuelve hasta que se edite. */
export const DEFAULT_ORIGIN: OriginSection = {
  eyebrow: 'Our Origin',
  title: 'The Valley Behind Every Stem',
  text: 'Our farm sits at 3,000 meters in a valley 40 km north of Cuenca, where fertile soil, no wind, twelve hours of daylight and Andean spring water support year-round production.',
  cta: { label: 'Meet Our Farm', href: '#origin' },
  imageKey: null,
  updatedAt: null,
};

export function normalizeOriginContent(input: OriginContent): OriginContent {
  const eyebrow = input.eyebrow.trim();
  const title = input.title.trim();
  const text = input.text.trim();
  const label = input.cta.label.trim();
  const href = input.cta.href.trim();
  if (!eyebrow) throw new BusinessRuleError('La etiqueta es obligatoria');
  if (!title) throw new BusinessRuleError('El título es obligatorio');
  if (!text) throw new BusinessRuleError('El texto es obligatorio');
  if (!label) throw new BusinessRuleError('El texto del botón es obligatorio');
  assertSafeHref(href, 'Botón');
  return { eyebrow, title, text, cta: { label, href } };
}

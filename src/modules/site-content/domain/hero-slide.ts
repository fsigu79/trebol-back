import { BusinessRuleError } from '../../../shared/domain/domain.error.js';
import { assertSafeHref } from './safe-href.js';

export { assertSafeHref } from './safe-href.js';

/**
 * Slide del hero (carrusel) del home de trebol-web: imagen de fondo, título,
 * descripción y dos botones. Se editan desde el admin en "Home › Hero".
 */
export interface CallToAction {
  label: string;
  href: string;
}

/** Lo que se edita en el formulario (la imagen se sube aparte). */
export interface HeroSlideContent {
  title: string;
  text: string;
  primaryCta: CallToAction;
  secondaryCta: CallToAction;
  /** Solo los activos se muestran en el sitio. */
  isActive: boolean;
}

export interface HeroSlide extends HeroSlideContent {
  id: string;
  /** Orden en el carrusel: 0 = primero. */
  position: number;
  /** Clave del archivo en el almacenamiento; null = sin imagen propia. */
  imageKey: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/** Más slides cansan al visitante y vuelven pesada la portada. */
export const MAX_HERO_SLIDES = 10;

function normalizeCta(cta: CallToAction, field: string): CallToAction {
  const normalized = { label: cta.label.trim(), href: cta.href.trim() };
  if (!normalized.label)
    throw new BusinessRuleError(`${field}: el texto es obligatorio`);
  assertSafeHref(normalized.href, field);
  return normalized;
}

/** Limpia y valida el contenido editable de un slide. */
export function normalizeHeroSlideContent(
  input: HeroSlideContent,
): HeroSlideContent {
  const title = input.title.trim();
  const text = input.text.trim();
  if (!title) throw new BusinessRuleError('El título es obligatorio');
  if (!text) throw new BusinessRuleError('La descripción es obligatoria');
  return {
    title,
    text,
    primaryCta: normalizeCta(input.primaryCta, 'Botón principal'),
    secondaryCta: normalizeCta(input.secondaryCta, 'Botón secundario'),
    isActive: input.isActive,
  };
}

export function assertCanAddSlide(currentCount: number): void {
  if (currentCount >= MAX_HERO_SLIDES) {
    throw new BusinessRuleError(
      `El hero admite hasta ${MAX_HERO_SLIDES} slides. Borra o reutiliza uno existente.`,
    );
  }
}

export { assertIsPermutation } from './safe-href.js';

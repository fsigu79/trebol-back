import { BusinessRuleError } from '../../../shared/domain/domain.error.js';
import { assertSafeHref } from './safe-href.js';

/**
 * Sección de certificaciones del home: título, introducción, botón, imagen de fondo y
 * la lista de certificaciones (nombre y texto). Se edita desde el admin en "Home › Certificaciones".
 */
export interface Certification {
  name: string;
  text: string;
}

export interface CertificationsContent {
  title: string;
  intro: string;
  cta: { label: string; href: string };
  /** En orden; se muestran en una grilla de 2 columnas. */
  items: Certification[];
}

export interface CertificationsSection extends CertificationsContent {
  /** null = sin imagen propia (el sitio usa la suya por defecto). */
  imageKey: string | null;
  /** null = nunca se editó: es el contenido por defecto. */
  updatedAt: Date | null;
}

export const CERTIFICATIONS_SECTION_KEY = 'home.certifications';

export const MAX_CERTIFICATIONS = 4;

export const CERTIFICATIONS_LIMITS = {
  title: 120,
  intro: 600,
  ctaLabel: 40,
  ctaHref: 500,
  name: 60,
  text: 400,
} as const;

/** Lo que el sitio muestra hoy: es lo que se devuelve hasta que se edite. */
export const DEFAULT_CERTIFICATIONS: CertificationsSection = {
  title: 'Certified From Field to Shipment',
  intro:
    "Independent audits verify how we grow, how we care for our team and how we prepare every export. We are also members of Expoflores, Ecuador's association of flower growers and exporters.",
  cta: { label: 'Our Quality Standards', href: '#certifications' },
  items: [
    {
      name: 'Flor Ecuador',
      text: 'Verified by third parties, it covers good agricultural practices, responsible resource use, labor rights, and health and safety, giving you a documented basis for responsible sourcing.',
    },
    {
      name: 'BASC Certified',
      text: 'Controls across production, packing and loading help keep shipments free from illicit contamination. For importers, a BASC-certified supplier supports security reviews such as U.S. CTPAT.',
    },
  ],
  imageKey: null,
  updatedAt: null,
};

export function normalizeCertificationsContent(
  input: CertificationsContent,
): CertificationsContent {
  const title = input.title.trim();
  const intro = input.intro.trim();
  const label = input.cta.label.trim();
  const href = input.cta.href.trim();
  if (!title) throw new BusinessRuleError('El título es obligatorio');
  if (!intro) throw new BusinessRuleError('La introducción es obligatoria');
  if (!label) throw new BusinessRuleError('El texto del botón es obligatorio');
  assertSafeHref(href, 'Botón');
  if (input.items.length === 0) {
    throw new BusinessRuleError('Agrega al menos una certificación');
  }
  if (input.items.length > MAX_CERTIFICATIONS) {
    throw new BusinessRuleError(`La sección admite hasta ${MAX_CERTIFICATIONS} certificaciones`);
  }
  const items = input.items.map((item, i) => {
    const name = item.name.trim();
    const text = item.text.trim();
    if (!name || !text) {
      throw new BusinessRuleError(`La certificación ${i + 1} necesita nombre y texto`);
    }
    return { name, text };
  });
  return { title, intro, cta: { label, href }, items };
}

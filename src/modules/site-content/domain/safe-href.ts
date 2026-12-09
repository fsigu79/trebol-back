import { BusinessRuleError } from '../../../shared/domain/domain.error.js';

/**
 * Destinos permitidos para un enlace del sitio: ancla (#seccion), ruta del sitio (/catalogo),
 * URL http(s), mailto: o tel:. Bloquea `javascript:`, `data:` y URLs relativas a protocolo (//).
 */
const SAFE_HREF =
  /^(#[\w-]*|\/(?!\/)[^\s]*|https?:\/\/[^\s/$.?#][^\s]*|mailto:[^\s@]+@[^\s@]+|tel:\+?[\d\s()-]{6,})$/i;

export function assertSafeHref(href: string, field: string): void {
  if (!SAFE_HREF.test(href)) {
    throw new BusinessRuleError(
      `${field}: el enlace debe empezar con #, /, http(s)://, mailto: o tel:`,
    );
  }
}

/** El nuevo orden debe nombrar cada elemento existente exactamente una vez. */
export function assertIsPermutation(
  existingIds: readonly string[],
  orderedIds: readonly string[],
): void {
  const existing = new Set(existingIds);
  const unique = new Set(orderedIds);
  const sameSet =
    unique.size === orderedIds.length &&
    unique.size === existing.size &&
    orderedIds.every((id) => existing.has(id));
  if (!sameSet) {
    throw new BusinessRuleError(
      'El orden debe incluir todos los elementos, cada uno una sola vez. Recarga la página e inténtalo de nuevo.',
    );
  }
}

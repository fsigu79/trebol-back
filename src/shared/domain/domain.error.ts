/**
 * Errores del dominio. No conocen HTTP: el filtro global
 * (shared/infrastructure/http/domain-exception.filter.ts) los traduce a códigos de estado.
 */
export abstract class DomainError extends Error {
  /**
   * `details`: campos extra que el cliente necesita además del mensaje
   * (p. ej. `unavailableProductIds`); el filtro los agrega al cuerpo de la respuesta.
   */
  constructor(
    message: string,
    readonly details?: Readonly<Record<string, unknown>>,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

/** El recurso no existe (404). */
export class NotFoundError extends DomainError {}

/** Choca con el estado actual, p. ej. un email o código repetido (409). */
export class ConflictError extends DomainError {}

/** Una regla de negocio impide la operación (422). */
export class BusinessRuleError extends DomainError {}

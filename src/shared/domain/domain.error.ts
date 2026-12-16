/**
 * Domain errors. They don't know about HTTP: the global filter
 * (shared/infrastructure/http/domain-exception.filter.ts) maps them to status codes.
 */
export abstract class DomainError extends Error {
  /**
   * `details`: extra fields the client needs besides the message
   * (e.g. `unavailableProductIds`); the filter adds them to the response body.
   */
  constructor(
    message: string,
    readonly details?: Readonly<Record<string, unknown>>,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

/** The resource doesn't exist (404). */
export class NotFoundError extends DomainError {}

/** Clashes with the current state, e.g. a duplicate email or code (409). */
export class ConflictError extends DomainError {}

/** A business rule prevents the operation (422). */
export class BusinessRuleError extends DomainError {}

/** The requester has no scope over that resource, even if they have the permission (403). */
export class ForbiddenError extends DomainError {}

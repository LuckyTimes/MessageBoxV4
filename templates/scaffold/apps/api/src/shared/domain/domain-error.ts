/** Error categories understood by the HTTP layer (see platform/http/domain-exception.filter.ts). */
export type DomainErrorKind = 'validation' | 'not_found' | 'conflict' | 'forbidden';

/** Base class for business errors. Subclasses set a stable machine-readable `code`. */
export abstract class DomainError extends Error {
  abstract readonly code: string;
  abstract readonly kind: DomainErrorKind;

  protected constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

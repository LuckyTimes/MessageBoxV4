import { DomainError } from '#shared/domain/domain-error';

export class InvalidLegacyAccountLogError extends DomainError {
  readonly code = 'LEGACY_ACCOUNT_LOG_INVALID';
  readonly kind = 'validation';
  constructor() {
    super('Legacy account log metadata is invalid.');
  }
}
export class LegacyAccountLogScopeError extends DomainError {
  readonly code = 'LEGACY_ACCOUNT_LOG_SCOPE';
  readonly kind = 'forbidden';
  constructor() {
    super('Legacy account log mapping is unavailable.');
  }
}
export class LegacyAccountLogConflictError extends DomainError {
  readonly code = 'LEGACY_ACCOUNT_LOG_CONFLICT';
  readonly kind = 'conflict';
  constructor() {
    super('Legacy account log provenance or deduplication conflicts.');
  }
}

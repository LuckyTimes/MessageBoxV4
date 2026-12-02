import { DomainError } from '#shared/domain/domain-error';

export class WorkspaceUnavailableError extends DomainError {
  readonly code = 'RESOURCE_UNAVAILABLE';
  readonly kind = 'not_found';
  constructor() {
    super('Workspace is unavailable');
  }
}

export class WorkspaceVersionConflictError extends DomainError {
  readonly code = 'VERSION_CONFLICT';
  readonly kind = 'conflict';
  constructor() {
    super('Workspace version conflicts');
  }
}

export class WorkspaceLifecycleInvalidError extends DomainError {
  readonly code = 'VALIDATION_FAILED';
  readonly kind = 'validation';
  constructor() {
    super('Workspace lifecycle is invalid');
  }
}

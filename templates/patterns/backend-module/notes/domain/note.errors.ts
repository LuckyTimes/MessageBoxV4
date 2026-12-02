import { DomainError } from '#shared/domain/domain-error';

export class NoteNotFoundError extends DomainError {
  readonly code = 'NOTE_NOT_FOUND';
  readonly kind = 'not_found';

  constructor(id: string) {
    super(`Note ${id} not found`);
  }
}

export class InvalidNoteTitleError extends DomainError {
  readonly code = 'NOTE_TITLE_INVALID';
  readonly kind = 'validation';

  constructor(maxLength: number) {
    super(`Note title must be 1-${maxLength} characters`);
  }
}

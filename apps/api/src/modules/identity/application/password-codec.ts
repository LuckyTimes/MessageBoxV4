import { DomainError } from '#shared/domain/domain-error';

export type PasswordVerification = 'matched' | 'mismatch' | 'unsupported';

export abstract class PasswordCodec {
  abstract supports(encoded: string): boolean;
  abstract hash(password: string, signal?: AbortSignal): Promise<string>;
  abstract verify(
    password: string,
    encoded: string,
    signal?: AbortSignal,
  ): Promise<PasswordVerification>;
}

export class InvalidPasswordError extends DomainError {
  readonly code = 'VALIDATION_FAILED';
  readonly kind = 'validation';

  constructor() {
    super('Password does not meet credential requirements.');
  }
}

export class PasswordCodecUnavailableError extends DomainError {
  readonly code = 'DEPENDENCY_UNAVAILABLE';
  readonly kind = 'unavailable';

  constructor() {
    super('Credential processing is unavailable.');
  }
}

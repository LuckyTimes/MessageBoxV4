export interface LoginAttemptStatements {
  readonly updateExisting: string;
  readonly allocationLock: string;
  readonly recheckExisting: string;
  readonly cleanupExpired: string;
  readonly countBuckets: string;
  readonly insertNew: string;
}
export interface LoginAttemptReservation {
  readonly allowed: boolean;
  readonly retryAfterSeconds: number;
}
export abstract class LoginAttemptWritePort {
  abstract reserveLoginAttempt(
    input: Readonly<{ bucketDigest: string }>,
    signal?: AbortSignal,
  ): Promise<LoginAttemptReservation>;
}
export abstract class LoginAttemptWriteRegistration {
  abstract registerLoginAttempt(statements: LoginAttemptStatements): void;
}
export interface SecurityDenialInput {
  readonly eventId: string;
  readonly action: 'authentication_denied' | 'sso_denied' | 'embed_denied';
  readonly reason:
    | 'AUTHENTICATION_REQUIRED'
    | 'SESSION_UNAVAILABLE'
    | 'ACCESS_DENIED'
    | 'LAUNCH_UNAVAILABLE'
    | 'RATE_LIMITED';
  readonly httpStatus: 401 | 403 | 410 | 429;
  readonly correlationId: string;
}
export abstract class SecurityDenialWritePort {
  abstract append(
    input: SecurityDenialInput,
    signal?: AbortSignal,
  ): Promise<'recorded' | 'failed_safe' | 'unknown'>;
}
export abstract class SecurityDenialWriteRegistration {
  abstract registerSecurityDenial(statement: string): void;
}

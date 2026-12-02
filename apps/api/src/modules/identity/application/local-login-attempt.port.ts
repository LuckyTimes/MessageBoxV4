export interface LocalLoginAttemptResult {
  readonly allowed: boolean;
  readonly retryAfterSeconds: number;
}
export interface LocalLoginAttemptInput {
  readonly trustedIp: string;
  readonly email: string;
}
export abstract class LocalLoginAttemptLimiter {
  abstract reserve(
    input: LocalLoginAttemptInput,
    signal?: AbortSignal,
  ): Promise<LocalLoginAttemptResult>;
}

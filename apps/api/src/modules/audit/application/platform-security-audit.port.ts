export type PlatformSecurityAction = 'authentication_denied' | 'sso_denied' | 'embed_denied';
export type PlatformSecurityReason =
  | 'AUTHENTICATION_REQUIRED'
  | 'SESSION_UNAVAILABLE'
  | 'ACCESS_DENIED'
  | 'LAUNCH_UNAVAILABLE'
  | 'RATE_LIMITED';
export type PlatformSecurityFailure = Readonly<{
  action: PlatformSecurityAction;
  reason: PlatformSecurityReason;
  correlationId: string;
}>;
export type PlatformSecurityAppendOutcome = 'recorded' | 'failed_safe' | 'unknown';

/** Call only outside a business transaction, after a known commit/rollback when one existed. */
export abstract class PlatformSecurityAuditPort {
  abstract appendFailure(
    input: PlatformSecurityFailure,
    signal?: AbortSignal,
  ): Promise<PlatformSecurityAppendOutcome>;
}

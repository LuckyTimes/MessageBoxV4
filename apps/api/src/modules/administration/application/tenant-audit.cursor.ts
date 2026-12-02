import type { CheckedAdministrationFacts } from '#modules/access';
import type { AuditReadWindow } from '#modules/audit';
import { DomainError } from '#shared/domain/domain-error';

export type TenantAuditCursorContext = Readonly<{
  authority: CheckedAdministrationFacts;
  limit: number;
}>;
export type TenantAuditContinuation = Readonly<{
  window: AuditReadWindow;
  issuedAt: number;
  expiresAt: number;
}>;
export class TenantAuditCursorExpiredError extends DomainError {
  readonly code = 'CURSOR_EXPIRED';
  readonly kind = 'conflict';
  constructor() {
    super('Administrative audit cursor is unavailable');
  }
}
export class TenantAuditCursorUnavailableError extends DomainError {
  readonly code = 'DEPENDENCY_UNAVAILABLE';
  readonly kind = 'unavailable';
  constructor() {
    super('Administrative audit pagination is unavailable');
  }
}

/** A cursor restricts an already authorized read; it never grants authority. */
export abstract class TenantAuditCursor {
  abstract assertAvailable(): void;
  abstract open(context: TenantAuditCursorContext, token: string): TenantAuditContinuation;
  abstract seal(
    context: TenantAuditCursorContext,
    window: AuditReadWindow,
    previous: TenantAuditContinuation | null,
  ): string;
}

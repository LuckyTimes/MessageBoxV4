import type { TransactionScope } from '#platform/database/transaction-scope';
import type { AuditAction, AuditEvent } from '../domain/audit-event.js';
import type { AccountLogInput } from './account-log.facade.js';

export const administrativeAuditActions = [
  'integration.create',
  'integration.update',
  'integration.rotate',
  'integration.delete',
  'mapping.update',
  'mapping.delete',
  'embed.open',
  'embed.enter',
  'embed.leave',
  'workspace.provision',
  'workspace.suspend',
  'workspace.resume',
  'owner.change',
  'admin.change',
  'sso.success',
  'sso.failure',
  'sso.revoke',
  'provider_read.boundary_block',
  'provider_read.boundary_reopen',
] as const satisfies readonly AuditAction[];

export type AuditReadTuple = Readonly<{ occurredAt: string; id: string }>;
export type AuditReadWindow = Readonly<{
  upperWindow: string;
  after: AuditReadTuple;
}>;
export type AuditReadQuery = Readonly<{
  limit: number;
  continuation?: AuditReadWindow;
}>;
export type AuditReadPage = Readonly<{
  items: readonly AuditEvent[];
  upperWindow: string;
  next: AuditReadTuple | null;
}>;

/**
 * Technical own-schema reader, not an authorization grant. Administration must
 * authorize/revalidate audit_read in the same genuine shared T10 scope.
 * No client tenant/filter/cursor is accepted here. A continuation is an internal
 * server-authenticated window/tuple; public cursor authentication belongs to
 * the caller. First-page upperWindow comes from the database statement clock.
 * Ordering is occurredAt DESC, id DESC; timestamps retain PostgreSQL precision.
 * This is a bounded time window, not a repeatable-read or ingestion snapshot:
 * a subsequently committed backdated event can appear on a later page.
 */
export abstract class AuditReadFacade {
  abstract list(scope: TransactionScope, query: AuditReadQuery): Promise<AuditReadPage>;
}

export type AuditAccountLogReadQuery = Readonly<{
  accountId: string;
  level: 'all' | AccountLogInput['level'];
  after?: AuditReadTuple;
  limit: number;
}>;

export type AuditAccountLogReadRow = AuditReadTuple &
  Readonly<{ tenantId: string }> &
  Pick<
    AccountLogInput,
    'accountId' | 'level' | 'operation' | 'direction' | 'outcome' | 'code' | 'httpStatus'
  >;

export abstract class AuditAccountLogReadPort {
  /**
   * The caller authorizes the account in its active tenant-authority and connections-account
   * shared scope. Pass a limit of 1–51 and an authenticated server tuple for continuation.
   * Rows are strictly below after and ordered by UTC microsecond occurredAt DESC, id DESC.
   */
  abstract read(
    scope: TransactionScope,
    query: AuditAccountLogReadQuery,
  ): Promise<readonly AuditAccountLogReadRow[]>;
}

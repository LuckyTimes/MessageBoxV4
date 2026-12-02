import { Inject, Injectable } from '@nestjs/common';
import { and, desc, eq, inArray, lt, lte, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import { DATABASE, TenantDatabase } from '#platform/database/transaction';
import { DatabaseUnavailableError, TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { DomainError } from '#shared/domain/domain-error';
import { parseAuditEvent, type AuditEvent } from '../../domain/audit-event.js';
import {
  administrativeAuditActions,
  AuditReadFacade,
  type AuditAccountLogReadPort,
  type AuditAccountLogReadQuery,
  type AuditAccountLogReadRow,
  type AuditReadQuery,
  type AuditReadPage,
  type AuditReadTuple,
} from '../../application/audit-read.facade.js';
import { mapAccountLog } from './account-log.mapper.js';
import { accountLogs } from './account-log.table.js';
import { auditEvents } from './audit-event.table.js';

const accountLogUuid = z.uuid().refine((value) => value === value.toLowerCase());
const accountLogPosition = z.strictObject({
  occurredAt: z.iso.datetime({ precision: 6 }),
  id: accountLogUuid,
});
const accountLogReadQuery = z.strictObject({
  accountId: accountLogUuid,
  level: z.enum(['all', 'info', 'warning', 'error']),
  after: accountLogPosition.optional(),
  limit: z.int().min(1).max(51),
});

class InvalidAuditReadQueryError extends DomainError {
  readonly code = 'VALIDATION_FAILED';
  readonly kind = 'validation';
  constructor() {
    super('Invalid administrative audit query');
  }
}

class InvalidAccountLogReadQueryError extends DomainError {
  readonly code = 'VALIDATION_FAILED';
  readonly kind = 'validation';
  constructor() {
    super('Invalid account log query');
  }
}

@Injectable()
export class DrizzleAuditReadFacade extends AuditReadFacade implements AuditAccountLogReadPort {
  constructor(
    @Inject(DATABASE) private readonly database: TenantDatabase,
    private readonly runner: TransactionRunner,
  ) {
    super();
  }

  async list(scope: TransactionScope, query: AuditReadQuery): Promise<AuditReadPage> {
    const input = snapshotQuery(query);
    const upperWindow = input.continuation?.upperWindow ?? (await this.upperWindow(scope));
    const after = input.continuation?.after;
    const connection = this.connection(scope);
    const rows = await connection
      .select({
        schemaVersion: auditEvents.schemaVersion,
        id: auditEvents.id,
        tenantId: auditEvents.tenantId,
        actorId: auditEvents.actorId,
        entityId: auditEvents.entityId,
        correlationId: auditEvents.correlationId,
        occurredAt: sql<string>`to_char(${auditEvents.occurredAt} at time zone 'UTC',
          'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`,
        action: auditEvents.action,
        level: auditEvents.level,
        outcome: auditEvents.outcome,
        reason: auditEvents.reason,
      })
      .from(auditEvents)
      .where(
        and(
          eq(auditEvents.tenantId, scope.tenantId),
          inArray(auditEvents.action, administrativeAuditActions),
          lte(auditEvents.occurredAt, upperWindow),
          continuationPredicate(after),
        ),
      )
      .orderBy(desc(auditEvents.occurredAt), desc(auditEvents.id))
      .limit(input.limit + 1);
    this.connection(scope);
    const events = rows.map((row) => restoreEvent(row, scope.tenantId));
    return page(events, input.limit, upperWindow);
  }

  async read(
    scope: TransactionScope,
    query: AuditAccountLogReadQuery,
  ): Promise<readonly AuditAccountLogReadRow[]> {
    const result = accountLogReadQuery.safeParse(query);
    if (!result.success) throw new InvalidAccountLogReadQueryError();
    const { accountId, level, after, limit } = result.data;
    const connection = this.accountConnection(scope, accountId);
    const rows = await connection
      .select({
        id: accountLogs.id,
        tenantId: accountLogs.tenantId,
        accountId: accountLogs.accountId,
        occurredAt: sql<string>`to_char(${accountLogs.createdAt} at time zone 'UTC',
          'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`,
        level: accountLogs.level,
        operation: accountLogs.operation,
        direction: accountLogs.direction,
        outcome: accountLogs.outcome,
        code: accountLogs.code,
        httpStatus: accountLogs.httpStatus,
      })
      .from(accountLogs)
      .where(
        and(
          eq(accountLogs.tenantId, scope.tenantId),
          eq(accountLogs.accountId, accountId),
          level === 'all' ? undefined : eq(accountLogs.level, level),
          accountLogAfter(after),
        ),
      )
      .orderBy(desc(accountLogs.createdAt), desc(accountLogs.id))
      .limit(limit);
    this.accountConnection(scope, accountId);
    return rows.map((row) => restoreAccountLog(row, scope.tenantId, accountId));
  }

  private accountConnection(scope: TransactionScope, accountId: string) {
    this.runner.assertActive(scope, {
      rank: 20,
      namespace: 'connections-account',
      tenantId: scope.tenantId,
      resourceId: accountId,
      mode: 'shared',
    });
    return this.connection(scope);
  }

  private async upperWindow(scope: TransactionScope): Promise<string> {
    const connection = this.connection(scope);
    const result = await connection.execute<{ upperWindow: string }>(
      sql`SELECT to_char(statement_timestamp() at time zone 'UTC',
        'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS "upperWindow"`,
    );
    this.connection(scope);
    const value = result.rows[0]?.upperWindow;
    if (!validTimestamp(value)) throw new DatabaseUnavailableError();
    return value;
  }

  private connection(scope: TransactionScope) {
    const binding = this.runner.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'shared',
    });
    return this.database.resolve(scope, binding);
  }
}

function accountLogAfter(after: AuditReadTuple | undefined) {
  if (after === undefined) return undefined;
  return sql`(${accountLogs.createdAt}, ${accountLogs.id})
    < (${after.occurredAt}::timestamptz, ${after.id}::uuid)`;
}

type StoredAccountLog = Omit<
  typeof accountLogs.$inferSelect,
  'createdAt' | 'updatedAt' | 'dedupeKey'
> &
  Pick<AuditReadTuple, 'occurredAt'>;

function restoreAccountLog(
  row: StoredAccountLog,
  expectedTenant: string,
  expectedAccount: string,
): AuditAccountLogReadRow {
  const { id, occurredAt, tenantId, ...metadata } = row;
  if (
    tenantId !== expectedTenant ||
    metadata.accountId !== expectedAccount ||
    !accountLogPosition.safeParse({ id, occurredAt }).success
  )
    throw new DatabaseUnavailableError();

  const safe = mapAccountLog({ ...metadata, dedupe: null, throttle: false });
  if (safe === null) throw new DatabaseUnavailableError();
  return {
    id,
    occurredAt,
    tenantId,
    accountId: safe.accountId,
    level: safe.level,
    operation: safe.operation,
    direction: safe.direction,
    outcome: safe.outcome,
    code: safe.code,
    httpStatus: safe.httpStatus,
  };
}

function validTimestamp(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/.test(value) &&
    Number.isFinite(Date.parse(value))
  );
}

function snapshotQuery(query: AuditReadQuery): AuditReadQuery {
  const limit = query.limit;
  const continuation = query.continuation;
  const snapshot =
    continuation === undefined
      ? { limit }
      : {
          limit,
          continuation: {
            upperWindow: continuation.upperWindow,
            after: { occurredAt: continuation.after.occurredAt, id: continuation.after.id },
          },
        };
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 50)
    throw new InvalidAuditReadQueryError();
  if (snapshot.continuation !== undefined) validateWindow(snapshot.continuation);
  return snapshot;
}

function validateWindow(window: NonNullable<AuditReadQuery['continuation']>): void {
  if (!validTimestamp(window.upperWindow) || !validTimestamp(window.after.occurredAt))
    throw new InvalidAuditReadQueryError();
  if (
    window.after.occurredAt > window.upperWindow ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(
      window.after.id,
    )
  )
    throw new InvalidAuditReadQueryError();
}

function continuationPredicate(after: AuditReadTuple | undefined) {
  if (after === undefined) return undefined;
  return or(
    lt(auditEvents.occurredAt, after.occurredAt),
    and(eq(auditEvents.occurredAt, after.occurredAt), lt(auditEvents.id, after.id)),
  );
}

function restoreEvent(input: unknown, tenantId: string): AuditEvent {
  const event = parseAuditEvent(input);
  if (event?.tenantId !== tenantId) throw new DatabaseUnavailableError();
  if (!administrativeAuditActions.some((action) => action === event.action))
    throw new DatabaseUnavailableError();
  return event;
}

function page(events: readonly AuditEvent[], limit: number, upperWindow: string): AuditReadPage {
  const items = Object.freeze(events.slice(0, limit));
  const last = items.at(-1);
  const next =
    events.length > limit && last !== undefined
      ? Object.freeze({ occurredAt: last.occurredAt, id: last.id })
      : null;
  return Object.freeze({ items, upperWindow, next });
}

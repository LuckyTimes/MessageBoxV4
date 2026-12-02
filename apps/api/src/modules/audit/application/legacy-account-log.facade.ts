import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope, TrustedTenantBinding } from '#platform/database/transaction-scope';
import {
  InvalidLegacyAccountLogError,
  LegacyAccountLogScopeError,
} from '../domain/legacy-account-log.error.js';
import {
  legacyAccountLogCodes,
  legacyAccountLogDedupe,
  legacyAccountLogDirections,
  legacyAccountLogLevels,
  legacyAccountLogOperations,
  legacyAccountLogOutcomes,
  type LegacyAccountLogBoundary,
  type LegacyAccountLogMapping,
  type LegacyAccountLogRow,
} from '../domain/legacy-account-log.js';

const uuid = z.guid().transform((value) => value.toLowerCase());
const sourceId = z
  .string()
  .regex(/^(?:0|-?[1-9][0-9]{0,18})$/u)
  .pipe(
    z.string().refine((value) => {
      const id = BigInt(value);
      return id >= -(2n ** 63n) && id < 2n ** 63n;
    }),
  );
// Source tooling renders UTC with six fractional digits directly in PostgreSQL.
const timestamp = z.iso.datetime({ precision: 6 }).refine((value) => !value.startsWith('0000-'));
const boundarySchema = z.strictObject({ id: sourceId, occurred_at: timestamp });
const rowSchema = boundarySchema.extend({
  company_id: uuid,
  account_id: uuid,
  level: z.enum(legacyAccountLogLevels),
  operation: z.enum(legacyAccountLogOperations),
  direction: z.enum(legacyAccountLogDirections),
  outcome: z.enum(legacyAccountLogOutcomes),
  code: z.enum(legacyAccountLogCodes).nullable(),
  http_status: z.int().min(100).max(599).nullable(),
  dedupe_key: z.string().regex(new RegExp(legacyAccountLogDedupe, 'u')).nullable(),
});
const mappingSchema = z.strictObject({
  sourceDatabaseId: uuid,
  sourceCompanyId: uuid,
  sourceAccountId: uuid,
  tenantId: uuid,
  accountId: uuid,
});

/** Server composition binds one verified source account to current owning facts in this scope. */
export type ResolveLegacyAccountLogMapping = (
  scope: TransactionScope,
) => Promise<LegacyAccountLogMapping | null>;
export type LegacyAccountLogStage = 'staged' | 'exact_repeat';
export type BoundMapping = Readonly<{
  binding: TrustedTenantBinding;
  mapping: LegacyAccountLogMapping;
}>;

export abstract class AuditLegacyAccountLogs {
  abstract stage(
    scope: TransactionScope,
    resolveMapping: ResolveLegacyAccountLogMapping,
    input: unknown,
  ): Promise<LegacyAccountLogStage>;

  /** Private reconciliation only. Pass the last tuple to continue, or null to start. */
  abstract readPage(
    scope: TransactionScope,
    resolveMapping: ResolveLegacyAccountLogMapping,
    before: unknown,
  ): Promise<readonly LegacyAccountLogRow[]>;
}

export abstract class LegacyAccountLogRepository {
  abstract append(
    scope: TransactionScope,
    bound: BoundMapping,
    row: LegacyAccountLogRow,
  ): Promise<LegacyAccountLogStage>;

  abstract readPage(
    scope: TransactionScope,
    bound: BoundMapping,
    before: LegacyAccountLogBoundary | null,
  ): Promise<readonly LegacyAccountLogRow[]>;
}

@Injectable()
export class ScopedLegacyAccountLogs extends AuditLegacyAccountLogs {
  constructor(
    private readonly transactions: TransactionRunner,
    private readonly repository: LegacyAccountLogRepository,
  ) {
    super();
  }

  async stage(
    scope: TransactionScope,
    resolveMapping: ResolveLegacyAccountLogMapping,
    input: unknown,
  ): Promise<LegacyAccountLogStage> {
    const parsed = rowSchema.safeParse(input);
    if (!parsed.success) throw new InvalidLegacyAccountLogError();
    const row = parsed.data;
    const bound = await this.bind(scope, resolveMapping);
    if (
      row.company_id !== bound.mapping.sourceCompanyId ||
      row.account_id !== bound.mapping.sourceAccountId
    )
      throw new LegacyAccountLogScopeError();
    return this.repository.append(scope, bound, row);
  }

  async readPage(
    scope: TransactionScope,
    resolveMapping: ResolveLegacyAccountLogMapping,
    before: unknown,
  ): Promise<readonly LegacyAccountLogRow[]> {
    const parsed = boundarySchema.nullable().safeParse(before);
    if (!parsed.success) throw new InvalidLegacyAccountLogError();
    return this.repository.readPage(scope, await this.bind(scope, resolveMapping), parsed.data);
  }

  private async bind(
    scope: TransactionScope,
    resolveMapping: ResolveLegacyAccountLogMapping,
  ): Promise<BoundMapping> {
    const binding = this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'shared',
    });
    let candidate: LegacyAccountLogMapping | null;
    try {
      candidate = await resolveMapping(scope);
    } catch {
      throw new LegacyAccountLogScopeError();
    }
    const result = mappingSchema.safeParse(candidate);
    if (!result.success || result.data.tenantId !== binding.tenantId)
      throw new LegacyAccountLogScopeError();
    this.transactions.assertActive(scope, {
      rank: 20,
      namespace: 'connections-account',
      tenantId: binding.tenantId,
      resourceId: result.data.accountId,
      mode: 'shared',
    });
    return { binding, mapping: result.data };
  }
}

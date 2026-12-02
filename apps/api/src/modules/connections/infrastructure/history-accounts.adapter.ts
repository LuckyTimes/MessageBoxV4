import { createHash } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { z } from 'zod';
import { DATABASE, TenantDatabase, type DatabaseConnection } from '#platform/database/transaction';
import { TransactionRunner, DatabaseUnavailableError } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { DomainError } from '#shared/domain/domain-error';
import {
  HistoryAccountsFacade,
  type HistoryAccount,
} from '../application/history-accounts.facade.js';
import { providerAccounts } from './persistence/provider-accounts.table.js';

const counter = z.int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const accountSchema = z.strictObject({
  accountId: z.uuid(),
  provider: z.enum(['telegram', 'whatsapp', 'max']),
  name: z.string(),
  nativeBinding: z.unknown(),
  configVersion: counter,
  accountGeneration: counter,
  effectiveCutoff: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}\+00:00$/u)
    .nullable(),
});
const nativePart = z
  .string()
  .min(1)
  .refine((value) => value.isWellFormed() && !/\p{Cc}/u.test(value));
const logicalBinding = z.object({
  connectorId: nativePart,
  companyId: nativePart,
  nativeAccountId: nativePart,
  profile: nativePart,
});
function accountProjection(row: z.infer<typeof accountSchema>): HistoryAccount {
  const { nativeBinding, ...account } = row;
  const parsed = logicalBinding.safeParse(nativeBinding);
  const nativeIdentityFingerprint = !parsed.success
    ? null
    : createHash('sha256')
        .update(
          JSON.stringify([
            row.provider,
            parsed.data.connectorId,
            parsed.data.companyId,
            parsed.data.nativeAccountId,
            parsed.data.profile,
          ]),
        )
        .digest('hex');
  return Object.freeze({ ...account, nativeIdentityFingerprint });
}
function accountIds(values: readonly string[]): readonly string[] {
  const parsed = z.array(z.uuid()).safeParse(values);
  if (!parsed.success) throw new DatabaseUnavailableError();
  const ids = parsed.data.map((id) => id.toLowerCase()).sort();
  if (new Set(ids).size !== ids.length) throw new DatabaseUnavailableError();
  return Object.freeze(ids);
}

@Injectable()
export class PostgresHistoryAccounts extends HistoryAccountsFacade {
  constructor(
    private readonly transactions: TransactionRunner,
    @Inject(DATABASE) private readonly database: TenantDatabase,
  ) {
    super();
  }

  async read(
    scope: TransactionScope,
    input: Readonly<{ accountIds: readonly string[] }>,
  ): Promise<readonly HistoryAccount[]> {
    const ids = accountIds(input.accountIds);
    return this.readBatches(scope, ids, () => this.connection(scope, ids));
  }

  async readUnreadSnapshot(
    scope: TransactionScope,
    input: Readonly<{ accountIds: readonly string[] }>,
  ): Promise<readonly HistoryAccount[]> {
    const ids = accountIds(input.accountIds);
    return this.readBatches(scope, ids, () => this.snapshotConnection(scope));
  }

  private async readBatches(
    scope: TransactionScope,
    ids: readonly string[],
    connection: () => DatabaseConnection,
  ): Promise<readonly HistoryAccount[]> {
    connection();
    const result: HistoryAccount[] = [];
    try {
      for (let offset = 0; offset < ids.length; offset += 100) {
        const rows = await connection()
          .select({
            accountId: providerAccounts.id,
            provider: providerAccounts.provider,
            name: providerAccounts.name,
            nativeBinding: providerAccounts.nativeBinding,
            configVersion: providerAccounts.configVersion,
            accountGeneration: providerAccounts.accountGeneration,
            effectiveCutoff: sql<string | null>`to_char(
              ${providerAccounts.acceptMessagesAfter} at time zone 'UTC',
              'YYYY-MM-DD"T"HH24:MI:SS.US"+00:00"')`,
          })
          .from(providerAccounts)
          .where(
            and(
              eq(providerAccounts.tenantId, scope.tenantId),
              inArray(providerAccounts.id, ids.slice(offset, offset + 100)),
            ),
          );
        connection();
        const parsed = z.array(accountSchema).safeParse(rows);
        if (!parsed.success) throw new DatabaseUnavailableError();
        result.push(...parsed.data.map(accountProjection));
      }
      if (result.length !== ids.length) throw new DatabaseUnavailableError();
      connection();
      return Object.freeze(result.map((account) => Object.freeze(account)));
    } catch (error: unknown) {
      if (error instanceof DomainError) throw error;
      throw new DatabaseUnavailableError();
    }
  }

  private snapshotConnection(scope: TransactionScope): DatabaseConnection {
    const binding = this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'exclusive',
    });
    return this.database.resolve(scope, binding);
  }

  private connection(scope: TransactionScope, ids: readonly string[]) {
    const binding = this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'shared',
    });
    for (const id of ids)
      this.transactions.assertActive(scope, {
        rank: 20,
        namespace: 'connections-account',
        tenantId: scope.tenantId,
        resourceId: id,
        mode: 'shared',
      });
    return this.database.resolve(scope, binding);
  }
}

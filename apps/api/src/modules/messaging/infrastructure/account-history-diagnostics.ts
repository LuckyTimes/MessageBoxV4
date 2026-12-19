import { createHash } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import {
  MessageBoxProviderAccountHistoryState,
  type MessageBoxProviderAccountHistory,
} from '@app/contracts';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import {
  AccountHistoryDiagnosticsRegistration,
  HistoryAccountsFacade,
  type AccountHistoryDiagnosticAccount,
  type InboundOrigin,
  type NativeInboundEnvelope,
} from '#modules/connections';
import { DATABASE, TenantDatabase, type DatabaseConnection } from '#platform/database/transaction';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { compareInboundTime } from '../domain/inbound-ingest.js';
import { inboundStreams } from './persistence/inbound-ingest.table.js';

const storedObservation = z.strictObject({
  binding: z.string().regex(/^[a-f0-9]{64}$/u),
  state: MessageBoxProviderAccountHistoryState,
  observedAt: z.iso.datetime({ offset: true }),
});

type HistoryBinding = Pick<
  InboundOrigin,
  | 'tenantId'
  | 'accountId'
  | 'provider'
  | 'nativeIdentityFingerprint'
  | 'accountGeneration'
  | 'resourceRevision'
  | 'effectiveCutoff'
>;

function fingerprint(binding: HistoryBinding): string {
  return createHash('sha256')
    .update(
      JSON.stringify([
        binding.tenantId,
        binding.accountId,
        binding.provider,
        binding.nativeIdentityFingerprint,
        binding.accountGeneration,
        binding.resourceRevision,
        binding.effectiveCutoff,
      ]),
    )
    .digest('hex');
}

function accountStream(tenantId: string, accountId: string) {
  return and(eq(inboundStreams.tenantId, tenantId), eq(inboundStreams.accountId, accountId));
}

async function findObservation(db: DatabaseConnection, tenantId: string, accountId: string) {
  const [row] = await db
    .select({ history: inboundStreams.historyObservation })
    .from(inboundStreams)
    .where(accountStream(tenantId, accountId));
  return storedObservation.safeParse(row?.history);
}

/** Records a new inbox event in the same transaction, under the exclusive inbound stream lock. */
export async function recordAccountHistory(
  db: DatabaseConnection,
  origin: InboundOrigin,
  event: Extract<NativeInboundEnvelope, { kind: 'history' }>,
): Promise<void> {
  const { tenantId, accountId } = origin;
  const previous = await findObservation(db, tenantId, accountId);
  if (previous.success && compareInboundTime(event.occurred_at, previous.data.observedAt) <= 0)
    return;

  await db
    .update(inboundStreams)
    .set({
      historyObservation: {
        binding: fingerprint(origin),
        state: event.payload.state,
        observedAt: event.occurred_at,
      } satisfies z.infer<typeof storedObservation>,
    })
    .where(accountStream(tenantId, accountId));
}

@Injectable()
export class AccountHistoryDiagnostics {
  constructor(
    private readonly transactions: TransactionRunner,
    @Inject(DATABASE) private readonly database: TenantDatabase,
    private readonly histories: HistoryAccountsFacade,
    registration: AccountHistoryDiagnosticsRegistration,
  ) {
    registration.register((scope, account) => this.read(scope, account));
  }

  private async read(
    scope: TransactionScope,
    account: AccountHistoryDiagnosticAccount,
  ): Promise<MessageBoxProviderAccountHistory> {
    const observed = await findObservation(
      this.connection(scope, account.id),
      scope.tenantId,
      account.id,
    );
    if (!observed.success) return { freshness: 'unknown', state: null, observedAt: null };

    if (observed.data.binding !== (await this.currentBinding(scope, account)))
      return { freshness: 'stale', state: null, observedAt: null };

    const { state, observedAt } = observed.data;
    return { freshness: 'current', state, observedAt };
  }

  private async currentBinding(
    scope: TransactionScope,
    account: AccountHistoryDiagnosticAccount,
  ): Promise<string | null> {
    if (!account.enabled) return null;
    const [history] = await this.histories.read(scope, { accountIds: [account.id] });
    if (
      history?.accountId !== account.id ||
      history.provider !== account.provider ||
      history.configVersion !== account.configVersion ||
      history.accountGeneration !== account.accountGeneration ||
      !history.nativeIdentityFingerprint ||
      !history.effectiveCutoff
    )
      return null;

    return fingerprint({
      tenantId: scope.tenantId,
      accountId: account.id,
      provider: history.provider,
      nativeIdentityFingerprint: history.nativeIdentityFingerprint,
      accountGeneration: history.accountGeneration,
      resourceRevision: account.resourceRevision,
      effectiveCutoff: history.effectiveCutoff,
    });
  }

  private connection(scope: TransactionScope, accountId: string): DatabaseConnection {
    const binding = this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'shared',
    });
    this.transactions.assertActive(scope, {
      rank: 20,
      namespace: 'connections-account',
      tenantId: binding.tenantId,
      resourceId: accountId,
      mode: 'shared',
    });
    return this.database.resolve(scope, binding);
  }
}

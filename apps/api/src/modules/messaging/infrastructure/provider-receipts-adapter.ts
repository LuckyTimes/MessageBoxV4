import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { and, eq, sql } from 'drizzle-orm';
import { ProviderReceiptAuthority, type CheckedProviderReceipt } from '#modules/connections';
import { TransactionRunner } from '#platform/database/transaction-runner';
import { DATABASE, TenantDatabase, type DatabaseConnection } from '#platform/database/transaction';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  ProviderReceiptsFacade,
  type ProviderReadObservation,
} from '../application/provider-receipts.js';
import {
  requireProviderEpoch,
  shouldAdvanceProviderRead,
  ProviderReadStateUnavailableError,
  ProviderReadBoundaryUnavailableError,
  type ProviderReadBoundary,
  type VerifiedProviderRead,
} from '../domain/provider-receipts.js';
import { providerReadWatermarks } from './persistence/message-reads.table.js';
import {
  providerReadBoundaries,
  providerReadChangeIntents,
} from './persistence/provider-read-boundaries.table.js';

@Injectable()
export class PostgresProviderReceipts extends ProviderReceiptsFacade {
  constructor(
    private readonly authority: ProviderReceiptAuthority,
    private readonly transactions: TransactionRunner,
    @Inject(DATABASE) private readonly database: TenantDatabase,
  ) {
    super();
  }

  async metadata(scope: TransactionScope, proof: unknown): Promise<ProviderReadBoundary> {
    const facts = await this.authority.revalidate(scope, proof, 'scope');
    const boundary = await this.boundary(scope, facts);
    await this.authority.revalidate(scope, proof, 'scope');
    return boundary;
  }

  async observe(scope: TransactionScope, proof: unknown): Promise<ProviderReadObservation> {
    const facts = await this.authority.revalidate(scope, proof, 'receipt');
    if (facts.claims.operation !== 'receipt') throw new ProviderReadBoundaryUnavailableError();
    const incoming = Object.freeze({
      boundaryEpoch: Number(facts.claims.route_epoch),
      nativeIdentityFingerprint: facts.nativeIdentityFingerprint,
      maxMessageId: facts.claims.max_message_id,
    });
    const boundary = await this.boundary(scope, facts);
    const previous = await this.connection(scope, facts)
      .select()
      .from(providerReadWatermarks)
      .where(
        and(
          eq(providerReadWatermarks.tenantId, facts.tenantId),
          eq(providerReadWatermarks.accountId, facts.accountId),
          eq(providerReadWatermarks.externalConversationId, facts.claims.peer_id),
        ),
      )
      .limit(1);
    const advanced = shouldAdvanceProviderRead(boundary, previous[0] ?? null, incoming);
    if (advanced) await this.advance(scope, facts, { incoming, previous: previous[0] ?? null });
    await this.authority.revalidate(scope, proof, 'receipt');
    return Object.freeze({ advanced });
  }

  private async boundary(
    scope: TransactionScope,
    facts: CheckedProviderReceipt,
  ): Promise<ProviderReadBoundary> {
    const rows = await this.connection(scope, facts)
      .select({ epoch: providerReadBoundaries.epoch, blocked: providerReadBoundaries.blocked })
      .from(providerReadBoundaries)
      .where(
        and(
          eq(providerReadBoundaries.tenantId, facts.tenantId),
          eq(providerReadBoundaries.accountId, facts.accountId),
          eq(providerReadBoundaries.externalConversationId, facts.claims.peer_id),
        ),
      )
      .limit(1);
    const boundary = rows[0] ?? { epoch: 0, blocked: false };
    requireProviderEpoch(boundary.epoch);
    return Object.freeze(boundary);
  }

  private async advance(
    scope: TransactionScope,
    facts: CheckedProviderReceipt,
    change: Readonly<{
      incoming: VerifiedProviderRead;
      previous: typeof providerReadWatermarks.$inferSelect | null;
    }>,
  ): Promise<void> {
    const observedAt = await this.storeWatermark(scope, facts, change);
    await this.connection(scope, facts)
      .insert(providerReadChangeIntents)
      .values({
        id: randomUUID(),
        tenantId: facts.tenantId,
        accountId: facts.accountId,
        externalConversationId: facts.claims.peer_id,
        ...change.incoming,
        observedAt,
        reason: 'provider_read_advanced',
      });
  }

  private async storeWatermark(
    scope: TransactionScope,
    facts: CheckedProviderReceipt,
    change: Readonly<{
      incoming: VerifiedProviderRead;
      previous: typeof providerReadWatermarks.$inferSelect | null;
    }>,
  ): Promise<string> {
    const db = this.connection(scope, facts);
    const value = {
      ...change.incoming,
      observedAt: sql<string>`statement_timestamp()`,
      updatedAt: sql<string>`statement_timestamp()`,
    };
    const result =
      change.previous === null
        ? await db
            .insert(providerReadWatermarks)
            .values({
              id: randomUUID(),
              tenantId: facts.tenantId,
              accountId: facts.accountId,
              externalConversationId: facts.claims.peer_id,
              ...value,
            })
            .onConflictDoNothing()
            .returning({ observedAt: providerReadWatermarks.observedAt })
        : await db
            .update(providerReadWatermarks)
            .set(value)
            .where(
              and(
                eq(providerReadWatermarks.id, change.previous.id),
                eq(providerReadWatermarks.tenantId, facts.tenantId),
                eq(providerReadWatermarks.accountId, facts.accountId),
                eq(providerReadWatermarks.externalConversationId, facts.claims.peer_id),
                eq(providerReadWatermarks.maxMessageId, change.previous.maxMessageId),
                sql`${providerReadWatermarks.boundaryEpoch} is not distinct from ${change.previous.boundaryEpoch}`,
                sql`${providerReadWatermarks.nativeIdentityFingerprint} is not distinct from ${change.previous.nativeIdentityFingerprint}`,
              ),
            )
            .returning({ observedAt: providerReadWatermarks.observedAt });
    const row = result[0];
    if (!row) throw new ProviderReadStateUnavailableError();
    return row.observedAt;
  }

  private connection(scope: TransactionScope, facts: CheckedProviderReceipt): DatabaseConnection {
    const binding = this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: facts.tenantId,
      resourceId: facts.tenantId,
      mode: 'shared',
    });
    this.transactions.assertActive(scope, {
      rank: 20,
      namespace: 'connections-account',
      tenantId: facts.tenantId,
      resourceId: facts.accountId,
      mode: 'shared',
    });
    this.transactions.assertActive(scope, {
      rank: 40,
      namespace: 'messaging-provider-read-peer',
      tenantId: facts.tenantId,
      resourceId: JSON.stringify([facts.accountId, facts.claims.peer_id]),
      mode: facts.purpose === 'receipt' ? 'exclusive' : 'shared',
    });
    return this.database.resolve(scope, binding);
  }
}

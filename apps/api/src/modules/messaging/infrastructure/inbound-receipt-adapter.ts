import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { and, eq, sql } from 'drizzle-orm';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type { InboundOrigin, NativeInboundEnvelope } from '#modules/connections';
import { InboundStore } from './inbound-store.js';
import { providerReadWatermarks } from './persistence/message-reads.table.js';
import {
  providerReadBoundaries,
  providerReadChangeIntents,
} from './persistence/provider-read-boundaries.table.js';
@Injectable()
export class InboundReceipts {
  constructor(private readonly store: InboundStore) {}
  async observe(
    scope: TransactionScope,
    origin: InboundOrigin,
    e: Extract<NativeInboundEnvelope, { kind: 'read_receipt' }>,
    check: () => Promise<void>,
  ): Promise<void> {
    const db = this.store.receipt(scope, origin.accountId, e.payload.external_conversation_id);
    const boundary = await this.boundary(scope, origin, e.payload.external_conversation_id, check);
    if (boundary?.blocked) return;
    const value = {
      tenantId: scope.tenantId,
      accountId: origin.accountId,
      externalConversationId: e.payload.external_conversation_id,
      maxMessageId: e.payload.max_message_id,
      boundaryEpoch: boundary?.epoch ?? 0,
      nativeIdentityFingerprint: origin.nativeIdentityFingerprint,
      observedAt: e.occurred_at,
    };
    const changed = await db
      .insert(providerReadWatermarks)
      .values({ id: randomUUID(), ...value })
      .onConflictDoUpdate({
        target: [
          providerReadWatermarks.tenantId,
          providerReadWatermarks.accountId,
          providerReadWatermarks.externalConversationId,
        ],
        setWhere: sql`${providerReadWatermarks.boundaryEpoch} is distinct from ${value.boundaryEpoch} or ${providerReadWatermarks.nativeIdentityFingerprint} is distinct from ${value.nativeIdentityFingerprint} or ${providerReadWatermarks.maxMessageId} < ${value.maxMessageId}`,
        set: {
          boundaryEpoch: value.boundaryEpoch,
          nativeIdentityFingerprint: value.nativeIdentityFingerprint,
          observedAt: value.observedAt,
          maxMessageId: value.maxMessageId,
        },
      })
      .returning({ id: providerReadWatermarks.id });
    await check();
    if (changed.length > 0) {
      await db
        .insert(providerReadChangeIntents)
        .values({ id: randomUUID(), ...value, reason: 'provider_read_advanced' });
      await check();
    }
  }
  private async boundary(
    scope: TransactionScope,
    origin: InboundOrigin,
    peer: string,
    check: () => Promise<void>,
  ) {
    const [boundary] = await this.store
      .receipt(scope, origin.accountId, peer)
      .select()
      .from(providerReadBoundaries)
      .where(
        and(
          eq(providerReadBoundaries.tenantId, scope.tenantId),
          eq(providerReadBoundaries.accountId, origin.accountId),
          eq(providerReadBoundaries.externalConversationId, peer),
        ),
      );
    await check();
    return boundary;
  }
}

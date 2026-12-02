import { createHash } from 'node:crypto';
import type { Client } from 'pg';
import { z } from 'zod';
import type { VerifiedDeliveryEvent } from '../../src/modules/connections/domain/delivery-observation.js';
const rowSchema = z.object({
  tenant_id: z.uuid(),
  account_id: z.uuid(),
  conversation_id: z.uuid(),
  message_id: z.uuid(),
  id: z.uuid(),
  provider_key: z.uuid(),
  revision: z.number(),
  account_generation: z.number(),
  provider: z.string(),
  native_binding: z.object({
    connectorId: z.string(),
    companyId: z.string(),
    nativeAccountId: z.string(),
    profile: z.string(),
  }),
});
/** Establishes labelled synthetic dispatch state only, never verified delivery evidence. */
export class DeliveryNativeState {
  constructor(private readonly admin: Client) {}
  async dispatched(
    tenantId: string,
    messageId: string,
    status: 'sending' | 'unknown' = 'sending',
  ): Promise<VerifiedDeliveryEvent> {
    const raw = await this.admin.query(
      'SELECT o.tenant_id,o.account_id,o.conversation_id,o.message_id,a.id,a.provider_key,a.revision::float8,o.account_generation::float8,c.provider,c.native_binding FROM messaging.outgoing_outbox o JOIN messaging.send_attempts a ON a.tenant_id=o.tenant_id AND a.id=o.current_attempt_id JOIN connections.accounts c ON c.tenant_id=o.tenant_id AND c.id=o.account_id WHERE o.tenant_id=$1 AND o.message_id=$2',
      [tenantId, messageId],
    );
    const row = rowSchema.parse(raw.rows[0]),
      n = row.native_binding;
    const nativeIdentityFingerprint = createHash('sha256')
      .update(
        JSON.stringify([row.provider, n.connectorId, n.companyId, n.nativeAccountId, n.profile]),
      )
      .digest('hex');
    await this.admin.query(
      'UPDATE messaging.send_attempts SET status=$3,native_identity_fingerprint=$4 WHERE tenant_id=$1 AND id=$2 AND native_identity_fingerprint IS NULL',
      [tenantId, row.id, status, nativeIdentityFingerprint],
    );
    await this.admin.query('UPDATE messaging.messages SET status=$3 WHERE tenant_id=$1 AND id=$2', [
      tenantId,
      messageId,
      status,
    ]);
    return {
      tenantId,
      accountId: row.account_id,
      conversationId: row.conversation_id,
      nativeIdentityFingerprint,
      accountGeneration: row.account_generation,
      providerKey: row.provider_key,
      externalId: null,
      issuerId: 'controlled-local-provider',
      eventId: row.id,
      evidenceKind: 'provider_receipt',
      messageId: null,
      attemptId: null,
      attemptRevision: null,
      outcome: 'failed',
      failureReason: 'provider_failed',
      failureRetryable: true,
      deliverySupported: null,
      deliveryNote: null,
    } satisfies VerifiedDeliveryEvent;
  }
  async rows(
    tenantId: string,
    messageId: string,
  ): Promise<
    readonly Readonly<{
      id: string;
      provider_key: string;
      status: string;
      revision: number;
      retryable: boolean;
      has_conflict: boolean;
      external_id: string | null;
    }>[]
  > {
    const result = await this.admin.query(
      'SELECT id,provider_key,status,revision::float8,retryable,has_conflict,external_id FROM messaging.send_attempts WHERE tenant_id=$1 AND message_id=$2 ORDER BY id',
      [tenantId, messageId],
    );
    return z
      .array(
        z.object({
          id: z.uuid(),
          provider_key: z.uuid(),
          status: z.string(),
          revision: z.number(),
          retryable: z.boolean(),
          has_conflict: z.boolean(),
          external_id: z.string().nullable(),
        }),
      )
      .parse(result.rows);
  }
}

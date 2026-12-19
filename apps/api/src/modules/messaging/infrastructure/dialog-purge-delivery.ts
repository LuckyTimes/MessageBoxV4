import { and, eq, sql } from 'drizzle-orm';
import type { DatabaseConnection } from '#platform/database/transaction';
import type { DeliveryClaim, DeliveryCorrelation } from './delivery-observation-correlation.js';
import { messages as m } from './persistence/messages.table.js';
import { outgoingOutbox as o, sendAttempts as a } from './persistence/outgoing-command.table.js';
import { subjects as s } from './persistence/subjects.table.js';
import {
  dialogPurgeBoundaries as b,
  dialogPurgeRoutes as r,
  dialogPurgeTombstones as t,
} from './persistence/dialog-purge-state.js';
import { purgedDispatches as p } from './persistence/dialog-purge-dispatch.table.js';

export type LocalAttemptProof = Pick<
  DeliveryClaim,
  | 'tenantId'
  | 'accountId'
  | 'conversationId'
  | 'providerKey'
  | 'nativeIdentityFingerprint'
  | 'accountGeneration'
  | 'externalId'
> & { readonly messageId: string };

export function localAttemptProof(
  state: DeliveryCorrelation,
  claim: DeliveryClaim,
): LocalAttemptProof | undefined {
  const match = state.rows.find((row) => row.attempt.providerKey === claim.providerKey);
  if (!match || !match.messageMatchesOrigin || match.origin.currentAttemptId !== match.attempt.id)
    return;
  if (
    state.rows.some((row) => row.origin.messageId !== match.origin.messageId) ||
    state.occupants.some((row) => row.id !== match.origin.messageId) ||
    state.facts.some(
      (fact) =>
        fact.providerKey !== claim.providerKey ||
        fact.conversationId !== claim.conversationId ||
        fact.accountGeneration !== claim.accountGeneration ||
        fact.nativeIdentityFingerprint !== claim.nativeIdentityFingerprint ||
        (fact.externalId !== null && fact.externalId !== claim.externalId),
    )
  )
    return;
  return { ...claim, messageId: match.origin.messageId };
}

// Only the immutable key of a local command in a later subject generation can reopen
// delivery correlation. Native message creation is validated separately by Connections.
export async function currentLocalAttempt(
  db: DatabaseConnection,
  subjectId: string,
  proof: LocalAttemptProof,
): Promise<boolean> {
  if (proof.providerKey === null) return false;
  const [row] = await db
    .select({ id: a.id })
    .from(o)
    .innerJoin(
      a,
      and(eq(a.tenantId, o.tenantId), eq(a.messageId, o.messageId), eq(a.id, o.currentAttemptId)),
    )
    .innerJoin(s, and(eq(s.tenantId, o.tenantId), eq(s.id, o.subjectId)))
    .innerJoin(m, and(eq(m.tenantId, o.tenantId), eq(m.id, o.messageId)))
    .where(
      and(
        eq(o.tenantId, proof.tenantId),
        eq(o.accountId, proof.accountId),
        eq(o.conversationId, proof.conversationId),
        eq(o.subjectId, subjectId),
        eq(o.messageId, proof.messageId),
        eq(o.accountGeneration, proof.accountGeneration),
        eq(a.providerKey, proof.providerKey),
        eq(a.nativeIdentityFingerprint, proof.nativeIdentityFingerprint),
        sql`${m.direction}='outbound' and ${m.source}='local' and ${m.subjectId}=${o.subjectId}
        and ${m.accountId}=${o.accountId} and ${m.conversationId}=${o.conversationId} and ${m.sessionId}=${o.sessionId}
        and ${s.archivedAt} is null and ${s.dialogGeneration}=${o.dialogGeneration}
        and exists (select 1 from ${b} where ${b.tenantId}=${o.tenantId} and ${b.subjectId}=${o.subjectId} and ${b.dialogGeneration}<${o.dialogGeneration})
        and not exists (select 1 from ${b} where ${b.tenantId}=${o.tenantId} and ${b.subjectId}=${o.subjectId} and ${b.dialogGeneration}>=${o.dialogGeneration})
        and not exists (select 1 from ${r} join ${b} on ${b.tenantId}=${r.tenantId} and ${b.id}=${r.boundaryId}
          where ${r.tenantId}=${o.tenantId} and ${r.accountId}=${o.accountId} and ${r.conversationId}=${o.conversationId} and ${b.subjectId}<>${o.subjectId})
        and not exists (select 1 from ${p} where ${p.tenantId}=${o.tenantId} and ${p.accountId}=${o.accountId}
          and ${p.conversationId}=${o.conversationId} and (${p.providerKey}=${a.providerKey} or ${p.messageId}=${m.id} or ${p.externalId}=${proof.externalId}))
        and not exists (select 1 from ${t} where ${t.tenantId}=${o.tenantId} and ${t.accountId}=${o.accountId}
          and ${t.conversationId}=${o.conversationId} and ${t.kind}='message' and (${t.identityId}=${m.id} or ${t.externalId}=${proof.externalId}))`,
      ),
    )
    .limit(1);
  return row !== undefined;
}

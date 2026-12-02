import { createHash } from 'node:crypto';
import { and, eq, inArray, isNotNull, or, sql, type SQL } from 'drizzle-orm';
import type { DatabaseConnection } from '#platform/database/transaction';
import type { HistoryAccount } from '#modules/connections';
import { DeliveryEvidenceUnavailableError } from '../domain/delivery-recovery.js';
import type { DeliveryDiscovery } from '../application/delivery-observations.js';
import { deliveryObservations as observations } from './persistence/delivery-recovery.table.js';
import {
  outgoingOutbox as outbox,
  sendAttempts as attempts,
} from './persistence/outgoing-command.table.js';
import { messages } from './persistence/messages.table.js';
import { subjects } from './persistence/subjects.table.js';
import { conversations } from './persistence/conversations.table.js';
import { historyTimestamp } from './persistence/history-messages.query.js';

export type StoredDeliveryFact = typeof observations.$inferSelect;
type DeliveryOrigin = Pick<
  StoredDeliveryFact,
  'tenantId' | 'accountId' | 'conversationId' | 'nativeIdentityFingerprint' | 'accountGeneration'
>;
export type DeliveryClaim = DeliveryOrigin &
  Pick<StoredDeliveryFact, 'providerKey' | 'externalId' | 'issuerId' | 'eventId'>;
export interface CorrelationRow {
  readonly origin: typeof outbox.$inferSelect;
  readonly attempt: typeof attempts.$inferSelect;
  readonly subjectVersion: number;
  readonly subjectGeneration: number;
  readonly archivedAt: string | null;
  readonly routeSubjectId: string;
  readonly messageMatchesOrigin: boolean;
  readonly occurredAt: string | null;
  readonly canonicalExternalId: string | null;
  readonly messageStatus: string | null;
}
export interface IdentityOccupant {
  readonly id: string;
  readonly subjectId: string;
  readonly conversationId: string;
  readonly externalId: string | null;
}
export interface DeliveryCorrelation {
  readonly rows: readonly CorrelationRow[];
  readonly facts: readonly StoredDeliveryFact[];
  readonly occupants: readonly IdentityOccupant[];
}
function originClaim(claim: DeliveryClaim): SQL {
  return sql`${outbox.conversationId} = ${claim.conversationId}::uuid
    and ${outbox.accountGeneration} = ${claim.accountGeneration}
    and ${attempts.nativeIdentityFingerprint} = ${claim.nativeIdentityFingerprint}
    and (${attempts.providerKey} = ${claim.providerKey}::uuid
      or (${claim.externalId}::text is not null and ${attempts.externalId} = ${claim.externalId}))`;
}
const messageMatchesOrigin = sql<boolean>`row(${messages.subjectId}, ${messages.accountId}, ${messages.conversationId},
  ${messages.sessionId}, ${messages.direction}, ${messages.source}) is not distinct from
  row(${outbox.subjectId}, ${outbox.accountId}, ${outbox.conversationId}, ${outbox.sessionId}, 'outbound', 'local')`;
async function loadRows(
  database: DatabaseConnection,
  seed: DeliveryClaim,
  claims: readonly DeliveryClaim[],
  messageIds: readonly string[],
): Promise<readonly CorrelationRow[]> {
  return database
    .select({
      origin: outbox,
      attempt: attempts,
      subjectVersion: subjects.version,
      subjectGeneration: subjects.dialogGeneration,
      archivedAt: subjects.archivedAt,
      routeSubjectId: conversations.subjectId,
      messageMatchesOrigin,
      occurredAt: historyTimestamp(sql`${messages.occurredAt}`),
      canonicalExternalId: messages.externalId,
      messageStatus: messages.status,
    })
    .from(outbox)
    .innerJoin(
      attempts,
      and(eq(attempts.tenantId, outbox.tenantId), eq(attempts.messageId, outbox.messageId)),
    )
    .innerJoin(
      messages,
      and(eq(messages.tenantId, outbox.tenantId), eq(messages.id, outbox.messageId)),
    )
    .innerJoin(
      subjects,
      and(eq(subjects.tenantId, outbox.tenantId), eq(subjects.id, outbox.subjectId)),
    )
    .innerJoin(
      conversations,
      and(
        eq(conversations.tenantId, outbox.tenantId),
        eq(conversations.id, outbox.conversationId),
        eq(conversations.accountId, outbox.accountId),
      ),
    )
    .where(
      and(
        eq(outbox.tenantId, seed.tenantId),
        eq(outbox.accountId, seed.accountId),
        or(...claims.map(originClaim), inArray(outbox.messageId, [...messageIds])),
      ),
    );
}
function factClaim(claim: DeliveryClaim): SQL {
  return sql`(${observations.issuerId} = ${claim.issuerId} and ${observations.eventId} = ${claim.eventId})
    or (${observations.conversationId} = ${claim.conversationId}::uuid
      and ${observations.nativeIdentityFingerprint} = ${claim.nativeIdentityFingerprint}
      and ${observations.accountGeneration} = ${claim.accountGeneration}
      and (${observations.providerKey} = ${claim.providerKey}::uuid
        or (${claim.externalId}::text is not null and ${observations.externalId} = ${claim.externalId})))`;
}
async function loadFacts(
  database: DatabaseConnection,
  seed: DeliveryClaim,
  claims: readonly DeliveryClaim[],
): Promise<readonly StoredDeliveryFact[]> {
  return database
    .select()
    .from(observations)
    .where(
      and(
        eq(observations.tenantId, seed.tenantId),
        eq(observations.accountId, seed.accountId),
        or(...claims.map(factClaim)),
      ),
    );
}
async function loadOccupants(
  database: DatabaseConnection,
  seed: DeliveryClaim,
  claims: readonly DeliveryClaim[],
): Promise<readonly IdentityOccupant[]> {
  const aliases = claims.filter((claim) => claim.externalId !== null);
  if (aliases.length === 0) return [];
  return database
    .select({
      id: messages.id,
      subjectId: messages.subjectId,
      conversationId: messages.conversationId,
      externalId: messages.externalId,
    })
    .from(messages)
    .where(
      and(
        eq(messages.tenantId, seed.tenantId),
        eq(messages.accountId, seed.accountId),
        isNotNull(messages.externalId),
        or(
          ...aliases.map((claim) =>
            and(
              eq(messages.conversationId, claim.conversationId),
              sql`${messages.externalId} = ${claim.externalId}`,
            ),
          ),
        ),
      ),
    );
}
function rowClaim(row: CorrelationRow, seed: DeliveryClaim): DeliveryClaim | null {
  if (row.attempt.nativeIdentityFingerprint === null) return null;
  return {
    ...seed,
    conversationId: row.origin.conversationId,
    accountGeneration: row.origin.accountGeneration,
    nativeIdentityFingerprint: row.attempt.nativeIdentityFingerprint,
    providerKey: row.attempt.providerKey,
    externalId: row.attempt.externalId,
  };
}
function uniqueClaims(values: readonly DeliveryClaim[]): readonly DeliveryClaim[] {
  const result = new Map<string, DeliveryClaim>();
  for (const value of values) {
    const key = JSON.stringify([
      value.conversationId,
      value.accountGeneration,
      value.nativeIdentityFingerprint,
      value.providerKey,
      value.externalId,
      value.issuerId,
      value.eventId,
    ]);
    result.set(key, value);
  }
  return [...result.values()];
}
export function discoveryOf(
  state: DeliveryCorrelation,
  account: HistoryAccount,
  requiredSubject: string | null,
): DeliveryDiscovery {
  const subjectIds = [
    ...new Set([
      ...state.rows.map((row) => row.origin.subjectId),
      ...state.occupants.map((row) => row.subjectId),
      ...(requiredSubject === null ? [] : [requiredSubject]),
    ]),
  ].sort();
  const fingerprint = createHash('sha256')
    .update(
      JSON.stringify([
        state.rows.toSorted((a, b) => a.attempt.id.localeCompare(b.attempt.id)),
        state.facts.toSorted((a, b) => a.id.localeCompare(b.id)),
        state.occupants.toSorted((a, b) => a.id.localeCompare(b.id)),
        account,
        subjectIds,
      ]),
    )
    .digest('hex');
  return Object.freeze({ subjectIds: Object.freeze(subjectIds), fingerprint });
}
export async function deliveryClosure(
  database: DatabaseConnection,
  seed: DeliveryClaim,
  account: HistoryAccount,
): Promise<DeliveryCorrelation> {
  let claims: readonly DeliveryClaim[] = [seed];
  let messageIds: readonly string[] = [];
  let previous = '';
  for (let round = 0; round < 16; round++) {
    const facts = await loadFacts(database, seed, claims);
    const expanded = uniqueClaims([...claims, ...facts]);
    const rows = await loadRows(database, seed, expanded, messageIds);
    const occupants = await loadOccupants(database, seed, expanded);
    const state = { rows, facts, occupants };
    const discovery = discoveryOf(state, account, null);
    if (discovery.subjectIds.length > 125) throw new DeliveryEvidenceUnavailableError();
    if (discovery.fingerprint === previous) return state;
    previous = discovery.fingerprint;
    messageIds = [
      ...new Set([...rows.map((row) => row.origin.messageId), ...occupants.map((row) => row.id)]),
    ];
    const links = rows.map((row) => rowClaim(row, seed)).filter((claim) => claim !== null);
    claims = uniqueClaims([...expanded, ...links]);
  }
  throw new DeliveryEvidenceUnavailableError();
}
export function eligibleDelivery(row: CorrelationRow, account: HistoryAccount): boolean {
  return (
    row.archivedAt === null &&
    row.subjectGeneration === row.origin.dialogGeneration &&
    eligibleDeliveryRoute(row, account)
  );
}
export function eligibleDeliveryRoute(row: CorrelationRow, account: HistoryAccount): boolean {
  return (
    row.routeSubjectId === row.origin.subjectId &&
    row.occurredAt !== null &&
    account.effectiveCutoff !== null &&
    row.occurredAt >= account.effectiveCutoff &&
    account.accountGeneration === row.origin.accountGeneration &&
    account.nativeIdentityFingerprint !== null &&
    account.nativeIdentityFingerprint === row.attempt.nativeIdentityFingerprint
  );
}
export function exactDeliveryOrigin(row: CorrelationRow, fact: DeliveryOrigin): boolean {
  return (
    row.origin.tenantId === fact.tenantId &&
    row.origin.accountId === fact.accountId &&
    row.origin.conversationId === fact.conversationId &&
    row.origin.accountGeneration === fact.accountGeneration &&
    row.attempt.nativeIdentityFingerprint === fact.nativeIdentityFingerprint
  );
}
export function correlatedRows(
  fact: DeliveryClaim,
  state: DeliveryCorrelation,
  account: HistoryAccount,
): readonly CorrelationRow[] {
  const candidates = state.rows.filter(
    (row) => eligibleDelivery(row, account) && exactDeliveryOrigin(row, fact),
  );
  if (fact.providerKey !== null)
    return candidates.filter((row) => row.attempt.providerKey === fact.providerKey);
  const linked = candidates.filter((row) => {
    const aliases = authoritativeAliases(row, state);
    return aliases.length === 1 && aliases[0] === fact.externalId;
  });
  return linked.length === 1 ? linked : [];
}

export function authoritativeAliases(
  row: CorrelationRow,
  state: DeliveryCorrelation,
  archivedFact?: StoredDeliveryFact,
): readonly string[] {
  const facts = state.facts.filter(
    (fact) =>
      exactDeliveryOrigin(row, fact) &&
      fact.providerKey === row.attempt.providerKey &&
      fact.externalId !== null,
  );
  const aliases = facts.map((fact) => fact.externalId).filter((id) => id !== null);
  const stored = row.attempt.externalId;
  if ((archivedFact || facts.length === 0) && stored !== null) aliases.push(stored);
  const unique = [...new Set(aliases)].sort();
  if (archivedFact?.externalId === null && stored === null && unique.length === 1) return [];
  return unique;
}

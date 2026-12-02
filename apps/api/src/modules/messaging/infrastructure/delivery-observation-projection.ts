import { createHash, randomUUID } from 'node:crypto';
import { and, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { HistoryAccount } from '#modules/connections';
import type { DatabaseConnection } from '#platform/database/transaction';
import { DeliveryRecoveryConflictError } from '../domain/delivery-recovery.js';
import {
  projectDeliveryAttempt,
  projectDelivery,
  type DeliveryFact,
} from '../domain/delivery-observations.js';
import { sendAttempts as attempts } from './persistence/outgoing-command.table.js';
import { messages } from './persistence/messages.table.js';
import { messagingChangeIntents } from './persistence/change-intents.table.js';
import {
  correlatedRows,
  eligibleDelivery,
  eligibleDeliveryRoute,
  authoritativeAliases,
  type CorrelationRow,
  type DeliveryCorrelation,
  type StoredDeliveryFact,
} from './delivery-observation-correlation.js';

const statusSchema = z.enum(['queued', 'sending', 'accepted', 'delivered', 'failed', 'unknown']);
export interface AttemptEffect {
  readonly row: CorrelationRow;
  readonly projection: ReturnType<typeof projectDeliveryAttempt>;
  readonly facts: readonly StoredDeliveryFact[];
  readonly externalId: string | null;
  readonly failureReason: string | null;
  readonly deliveryNote: string | null;
  readonly digest: string;
}
function hasEventCollision(fact: StoredDeliveryFact, state: DeliveryCorrelation): boolean {
  return state.facts.some(
    (other) =>
      other.issuerId === fact.issuerId &&
      other.eventId === fact.eventId &&
      other.payloadDigest !== fact.payloadDigest,
  );
}
interface ArchivedDelivery {
  readonly row: CorrelationRow;
  readonly fact: StoredDeliveryFact;
}
function identityConflict(
  row: CorrelationRow,
  state: DeliveryCorrelation,
  account: HistoryAccount,
  proof: Readonly<{ aliases: readonly string[]; historical: boolean }>,
): boolean {
  const { aliases, historical } = proof;
  if (aliases.length > 1) return true;
  const alias = aliases[0];
  if (alias === undefined) return false;
  const otherClaim = state.rows.some(
    (other) =>
      other.origin.messageId !== row.origin.messageId &&
      (historical ? eligibleDeliveryRoute(other, account) : eligibleDelivery(other, account)) &&
      other.origin.conversationId === row.origin.conversationId &&
      other.attempt.nativeIdentityFingerprint === row.attempt.nativeIdentityFingerprint &&
      authoritativeAliases(other, state).includes(alias),
  );
  return (
    otherClaim ||
    state.occupants.some(
      (other) =>
        other.id !== row.origin.messageId &&
        other.conversationId === row.origin.conversationId &&
        other.externalId === alias,
    )
  );
}
function normalizedFacts(
  facts: readonly StoredDeliveryFact[],
  state: DeliveryCorrelation,
  allowRetry: boolean,
): DeliveryFact[] {
  const result: DeliveryFact[] = [];
  for (const fact of facts) {
    if (fact.outcome === 'accepted' || fact.outcome === 'delivered')
      result.push({ kind: fact.outcome });
    if (fact.outcome === 'failed')
      result.push({ kind: 'failed', retryable: allowRetry && fact.failureRetryable });
    if (hasEventCollision(fact, state)) result.push({ kind: 'event_collision' });
  }
  return result;
}
export function deliveryEffect(
  row: CorrelationRow,
  state: DeliveryCorrelation,
  account: HistoryAccount,
  archivedFact?: StoredDeliveryFact,
): AttemptEffect {
  const facts = archivedFact ? [archivedFact] : correlatedFacts(row, state, account);
  const historical = archivedFact !== undefined;
  const aliases = authoritativeAliases(row, state, archivedFact);
  const normalized = normalizedFacts(facts, state, !historical);
  const collision =
    facts.length > 0 && identityConflict(row, state, account, { aliases, historical });
  if (collision) normalized.push({ kind: 'identity_collision' });
  if (row.attempt.hasConflict) normalized.push({ kind: 'event_collision' });
  const projection = projectDeliveryAttempt({
    attemptId: row.attempt.id,
    status: statusSchema.parse(row.attempt.status),
    facts: normalized,
  });
  const externalId = collision ? null : (aliases[0] ?? null);
  const failureReason =
    projection.status === 'failed' ? firstFactValue(facts, 'failureReason') : null;
  const deliveryNote =
    projection.status === 'delivered' ? null : firstFactValue(facts, 'deliveryNote');
  const effect = { row, facts, projection, externalId, failureReason, deliveryNote };
  return { ...effect, digest: effectDigest(effect, state) };
}
function firstFactValue<K extends 'failureReason' | 'deliveryNote'>(
  facts: readonly StoredDeliveryFact[],
  key: K,
): StoredDeliveryFact[K] {
  return (
    facts
      .map((fact) => fact[key])
      .filter((value) => value !== null)
      .sort()[0] ?? null
  );
}
function correlatedFacts(
  row: CorrelationRow,
  state: DeliveryCorrelation,
  account: HistoryAccount,
): readonly StoredDeliveryFact[] {
  return state.facts.filter((fact) =>
    correlatedRows(fact, state, account).some((match) => match.attempt.id === row.attempt.id),
  );
}
function effectDigest(effect: Omit<AttemptEffect, 'digest'>, state: DeliveryCorrelation): string {
  const { row, facts, projection, externalId, failureReason, deliveryNote } = effect;
  const collisions = facts
    .filter((fact) => hasEventCollision(fact, state))
    .flatMap((fact) =>
      state.facts
        .filter((other) => other.issuerId === fact.issuerId && other.eventId === fact.eventId)
        .map((other) => other.payloadDigest),
    );
  const digest = createHash('sha256')
    .update(
      JSON.stringify([
        'delivery-projection-v1',
        row.attempt.providerKey,
        row.attempt.nativeIdentityFingerprint,
        row.origin.accountGeneration,
        row.origin.dialogGeneration,
        facts.map((fact) => fact.payloadDigest).sort(),
        [...new Set(collisions)].sort(),
        projection,
        externalId,
        failureReason,
        deliveryNote,
      ]),
    )
    .digest('hex');
  return digest;
}
async function writeAttempt(database: DatabaseConnection, effect: AttemptEffect): Promise<number> {
  const { row, projection } = effect;
  if (row.attempt.projectionDigest === effect.digest) return row.attempt.revision;
  const updated = await database
    .update(attempts)
    .set({
      status: projection.status,
      retryable: projection.retryable,
      hasConflict: projection.conflict,
      externalId: effect.externalId,
      failureReason: effect.failureReason,
      deliveryNote: effect.deliveryNote,
      projectionDigest: effect.digest,
      revision: sql`${attempts.revision} + 1`,
      updatedAt: sql`now()`,
    })
    .where(
      and(
        eq(attempts.tenantId, row.origin.tenantId),
        eq(attempts.id, row.attempt.id),
        eq(attempts.revision, row.attempt.revision),
      ),
    )
    .returning({ revision: attempts.revision });
  if (updated.length !== 1 || !updated[0]) throw new DeliveryRecoveryConflictError();
  return updated[0].revision;
}
function cachedEffectFacts(effect: AttemptEffect): readonly DeliveryFact[] {
  const facts: DeliveryFact[] = [];
  if (effect.projection.conflict) facts.push({ kind: 'event_collision' });
  if (effect.projection.status === 'failed')
    facts.push({ kind: 'failed', retryable: effect.projection.retryable });
  return facts;
}
export function messageProjection(
  effects: readonly AttemptEffect[],
  currentAttemptId: string,
): ReturnType<typeof projectDelivery> {
  return projectDelivery(
    effects.map((effect) => ({
      attemptId: effect.row.attempt.id,
      status: effect.projection.status,
      facts: cachedEffectFacts(effect),
    })),
    currentAttemptId,
  );
}
async function writeMessage(
  database: DatabaseConnection,
  group: readonly AttemptEffect[],
  changed: boolean,
  historical: boolean,
): Promise<boolean> {
  const first = group[0];
  if (!first) return false;
  const initial = group.find(
    (effect) =>
      effect.row.attempt.providerKey === effect.row.origin.messageId &&
      (!historical || effect.facts.length > 0),
  );
  const externalId = initial === undefined ? first.row.canonicalExternalId : initial.externalId;
  const projection = messageProjection(group, first.row.origin.currentAttemptId);
  const differs =
    projection.status !== first.row.messageStatus || externalId !== first.row.canonicalExternalId;
  if (differs)
    await database
      .update(messages)
      .set({
        status: projection.status,
        externalId,
        updatedAt: sql`now()`,
      })
      .where(
        and(
          eq(messages.tenantId, first.row.origin.tenantId),
          eq(messages.id, first.row.origin.messageId),
        ),
      );
  // Archival recovery writes historical delivery data without notifying the new generation.
  if (historical) return changed || differs;
  if (!changed && !differs) return false;
  await database.insert(messagingChangeIntents).values({
    id: randomUUID(),
    tenantId: first.row.origin.tenantId,
    subjectId: first.row.origin.subjectId,
    subjectVersion: first.row.subjectVersion,
    dialogGeneration: first.row.subjectGeneration,
    reason: 'message:delivery',
  });
  return true;
}
export interface AppliedProjection {
  readonly changed: boolean;
  readonly pending: boolean;
  readonly revisions: ReadonlyMap<string, number>;
}
export async function projectDeliveryCorrelation(
  database: DatabaseConnection,
  state: DeliveryCorrelation,
  account: HistoryAccount,
  archived?: ArchivedDelivery,
): Promise<AppliedProjection> {
  const revisions = new Map<string, number>();
  const effects = state.rows
    .filter((row) =>
      archived
        ? row.origin.messageId === archived.row.origin.messageId
        : eligibleDelivery(row, account),
    )
    .map((row) => {
      const fact = row.attempt.id === archived?.row.attempt.id ? archived.fact : undefined;
      return deliveryEffect(row, state, account, fact);
    });
  const ids = new Set(
    effects.flatMap(({ row, facts }) => (facts.length ? [row.origin.messageId] : [])),
  );
  let changed = false;
  for (const id of ids) {
    const group = effects.filter((effect) => effect.row.origin.messageId === id);
    let groupChanged = false;
    for (const effect of group) {
      if (effect.facts.length === 0) continue;
      const revision = await writeAttempt(database, effect);
      revisions.set(effect.row.attempt.id, revision);
      groupChanged = groupChanged || revision !== effect.row.attempt.revision;
    }
    changed =
      (await writeMessage(database, group, groupChanged, archived !== undefined)) || changed;
  }
  const historical = effects.find((effect) => effect.row.attempt.id === archived?.row.attempt.id);
  const pending = state.facts.some((fact) =>
    fact.id === archived?.fact.id
      ? fact.externalId !== null && historical?.externalId === null
      : correlatedRows(fact, state, account).length !== 1,
  );
  return { changed, pending, revisions };
}

import { DeliveryRetryReceipts } from './delivery-retry-receipts.js';
import {
  captureLookup,
  captureEvent,
  validateNoInitiation,
  storedFact,
  exactNoInitiation,
  type CapturedEvidence,
} from './delivery-observation-facts.js';
import { randomUUID } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import {
  DeliveryObservationFacade,
  HistoryAccountsFacade,
  type HistoryAccount,
} from '#modules/connections';
import type { TenantDatabase, DatabaseConnection } from '#platform/database/transaction';
import type { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope, LockPlan } from '#platform/database/transaction-scope';
import {
  DeliveryObservationRepository,
  DeliveryCandidatesChangedError,
  type DeliveryEvidenceHandle,
  type DeliveryDiscovery,
  type AppliedDeliveryEvidence,
  type AdmittedRetryEvidence,
} from '../application/delivery-observations.js';
import type {
  AcceptedDeliveryRetry,
  CurrentDelivery,
} from '../application/delivery-recovery.repository.js';
import { DeliveryEvidenceUnavailableError } from '../domain/delivery-recovery.js';
import { deliveryObservations as observations } from './persistence/delivery-recovery.table.js';
import {
  deliveryClosure,
  discoveryOf,
  type DeliveryCorrelation,
  type DeliveryClaim,
} from './delivery-observation-correlation.js';
import {
  projectDeliveryCorrelation,
  type AppliedProjection,
} from './delivery-observation-projection.js';
import type { DialogPurgeFence } from './dialog-purge-fence.js';
import { archivedLookupTarget } from './delivery-status-query.js';

interface EvidencePlan {
  readonly claim: DeliveryClaim;
  readonly operationId: string;
  readonly locks: LockPlan;
  readonly subjectId: string | null;
}
export class PostgresDeliveryObservations extends DeliveryObservationRepository {
  private readonly receipts = new DeliveryRetryReceipts();
  constructor(
    private readonly persistence: Readonly<{
      transactions: TransactionRunner;
      database: TenantDatabase;
    }>,
    private readonly observations: DeliveryObservationFacade,
    private readonly accounts: HistoryAccountsFacade,
    private readonly purgeFence?: DialogPurgeFence,
  ) {
    super();
  }
  private plan(evidence: DeliveryEvidenceHandle): EvidencePlan {
    if (evidence.kind === 'event') {
      const plan = this.observations.planEvent(evidence.handle);
      return {
        claim: plan.event,
        operationId: plan.operationId,
        locks: plan.locks,
        subjectId: null,
      };
    }
    const plan = this.observations.planObservation(evidence.handle);
    return {
      claim: {
        ...plan.snapshot,
        issuerId: plan.issuerId,
        eventId: plan.eventId,
        externalId: plan.externalId,
      },
      operationId: plan.operationId,
      locks: plan.locks,
      subjectId: plan.snapshot.subjectId,
    };
  }
  private connection(scope: TransactionScope, accountId: string): DatabaseConnection {
    const binding = this.persistence.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'shared',
    });
    this.persistence.transactions.assertActive(scope, {
      rank: 20,
      namespace: 'connections-account',
      tenantId: scope.tenantId,
      resourceId: accountId,
      mode: 'exclusive',
    });
    return this.persistence.database.resolve(scope, binding);
  }
  async discover(
    scope: TransactionScope,
    evidence: DeliveryEvidenceHandle,
  ): Promise<DeliveryDiscovery> {
    const plan = this.plan(evidence);
    if (scope.tenantId !== plan.claim.tenantId) throw new DeliveryEvidenceUnavailableError();
    const database = this.connection(scope, plan.claim.accountId);
    const account = (await this.accounts.read(scope, { accountIds: [plan.claim.accountId] }))[0];
    if (!account) throw new DeliveryEvidenceUnavailableError();
    const state = await deliveryClosure(database, plan.claim, account);
    const discovery = await this.discoverFence(scope, state, account, plan);
    this.requireBound(plan, discovery);
    this.connection(scope, plan.claim.accountId);
    return discovery;
  }
  private async discoverFence(
    scope: TransactionScope,
    state: DeliveryCorrelation,
    account: HistoryAccount,
    plan: EvidencePlan,
  ): Promise<DeliveryDiscovery> {
    const discovery = discoveryOf(state, account, plan.subjectId);
    return this.purgeFence?.deliveryDiscovery(scope, state, plan.claim, discovery) ?? discovery;
  }

  private requireBound(plan: EvidencePlan, discovery: DeliveryDiscovery): void {
    const total =
      plan.locks.filter((lock) => lock.rank !== 30).length + discovery.subjectIds.length;
    if (total > 128) throw new DeliveryEvidenceUnavailableError();
  }
  private requireSubjects(scope: TransactionScope, discovery: DeliveryDiscovery): void {
    for (const id of discovery.subjectIds)
      this.persistence.transactions.assertActive(scope, {
        rank: 30,
        namespace: 'messaging-subject',
        tenantId: scope.tenantId,
        resourceId: id,
        mode: 'exclusive',
      });
  }
  private async capture(
    scope: TransactionScope,
    evidence: DeliveryEvidenceHandle,
  ): Promise<CapturedEvidence> {
    if (evidence.kind === 'lookup')
      return captureLookup(
        await this.observations.consume(scope, evidence.authorization, evidence.handle),
      );
    const checked = await this.observations.consumeEvent(scope, evidence.handle);
    return captureEvent(checked.event, checked.projection === 'historical_pending');
  }
  async apply(
    scope: TransactionScope,
    evidence: DeliveryEvidenceHandle,
    discovery: DeliveryDiscovery,
  ): Promise<AppliedDeliveryEvidence> {
    const plan = this.plan(evidence);
    if (scope.tenantId !== plan.claim.tenantId || scope.operationId !== plan.operationId)
      throw new DeliveryEvidenceUnavailableError();
    const database = this.connection(scope, plan.claim.accountId);
    const account = (await this.accounts.read(scope, { accountIds: [plan.claim.accountId] }))[0];
    if (!account) throw new DeliveryEvidenceUnavailableError();
    const before = await deliveryClosure(database, plan.claim, account);
    const current = await this.discoverFence(scope, before, account, plan);
    if (current.fingerprint !== discovery.fingerprint) throw new DeliveryCandidatesChangedError();
    this.requireBound(plan, current);
    this.requireSubjects(scope, current);
    await this.purgeFence?.requireDeliveryClosure(scope, before, plan.claim);
    const captured = await this.capture(scope, evidence);
    const { inserted, projected } = await this.applyProjection(scope, database, captured, {
      before,
      account,
      subjectId: plan.subjectId,
    });
    this.connection(scope, plan.claim.accountId);
    return {
      inserted: inserted.length === 1,
      changed: projected.changed,
      pending: projected.pending,
      retryReceipt: this.receipts.issueLookup(scope, captured.lookup, projected.revisions),
      retryRevision:
        captured.lookup === null
          ? null
          : (projected.revisions.get(captured.lookup.snapshot.attemptId) ?? null),
    };
  }
  private async applyProjection(
    scope: TransactionScope,
    database: DatabaseConnection,
    captured: CapturedEvidence,
    {
      before,
      account,
      subjectId,
    }: Readonly<{
      before: DeliveryCorrelation;
      account: HistoryAccount;
      subjectId: string | null;
    }>,
  ): Promise<{ inserted: readonly { id: string }[]; projected: AppliedProjection }> {
    validateNoInitiation(captured, before);
    const archived =
      captured.lookup === null
        ? null
        : archivedLookupTarget(before, account, captured.lookup.snapshot);
    const inserted = await database
      .insert(observations)
      .values({
        ...captured.values,
        id: randomUUID(),
      })
      .onConflictDoNothing()
      .returning({ id: observations.id });
    const state = await deliveryClosure(database, captured.values, account);
    this.requireSubjects(scope, discoveryOf(state, account, subjectId));
    await this.purgeFence?.requireDeliveryClosure(scope, state, captured.values);
    if (captured.historical)
      return { inserted, projected: { changed: false, pending: true, revisions: new Map() } };
    const target =
      archived === null ? undefined : { row: archived, fact: storedFact(state.facts, captured) };
    const projected = await projectDeliveryCorrelation(database, state, account, target);
    return { inserted, projected };
  }

  async takeRetry(
    scope: TransactionScope,
    input: AcceptedDeliveryRetry,
    current: CurrentDelivery,
  ): Promise<AdmittedRetryEvidence> {
    this.connection(scope, input.command.accountId);
    this.requireSubjects(scope, { subjectIds: [input.command.subjectId], fingerprint: '' });
    const expected = current.attempts.find(
      (attempt) => attempt.id === input.command.expectedAttemptId,
    );
    if (!expected?.nativeIdentityFingerprint || !current.projection.retryable)
      throw new DeliveryEvidenceUnavailableError();
    await this.purgeFence?.requireDelivery(scope, input.command, {
      ...current.origin,
      providerKey: expected.providerKey,
      nativeIdentityFingerprint: expected.nativeIdentityFingerprint,
      externalId: expected.externalId,
    });
    if (input.evidenceReceipt !== null) return this.receipts.take(scope, input, current);
    return this.readNoInitiation(scope, input, current);
  }
  private async readNoInitiation(
    scope: TransactionScope,
    input: AcceptedDeliveryRetry,
    current: CurrentDelivery,
  ): Promise<AdmittedRetryEvidence> {
    const expected = current.attempts.find(
      (attempt) => attempt.id === input.command.expectedAttemptId,
    );
    if (!expected?.nativeIdentityFingerprint) throw new DeliveryEvidenceUnavailableError();
    const database = this.connection(scope, input.command.accountId);
    const candidates = await database
      .select()
      .from(observations)
      .where(
        and(
          eq(observations.tenantId, scope.tenantId),
          eq(observations.accountId, input.command.accountId),
          eq(observations.conversationId, input.command.conversationId),
          eq(observations.evidenceKind, 'dispatch_no_initiation'),
          eq(observations.providerKey, expected.providerKey),
          eq(observations.nativeIdentityFingerprint, expected.nativeIdentityFingerprint),
          eq(observations.accountGeneration, current.origin.accountGeneration),
        ),
      );
    const seed = candidates.find(
      (fact) => fact.attemptRevision !== null && fact.attemptRevision + 1 === expected.revision,
    );
    if (!seed) throw new DeliveryEvidenceUnavailableError();
    const account = (await this.accounts.read(scope, { accountIds: [input.command.accountId] }))[0];
    if (!account) throw new DeliveryEvidenceUnavailableError();
    const state = await deliveryClosure(database, seed, account);
    const row = state.rows.find(
      (candidate) => candidate.attempt.id === input.command.expectedAttemptId,
    );
    if (
      !row ||
      !exactNoInitiation(row, state, account) ||
      row.attempt.nativeIdentityFingerprint === null
    )
      throw new DeliveryEvidenceUnavailableError();
    this.connection(scope, input.command.accountId);
    return this.receipts.issueNoInitiation(scope, input, current, row);
  }
}

import { randomBytes } from 'node:crypto';
import { RevocationFacade, type AccessContextRequest } from '#modules/access';
import { LocalAuthenticationFacade, type LocalMutationHeaders } from '#modules/identity';
import type { TransactionRunner } from '#platform/database/transaction-runner';
import type { LockKey, LockMode, TransactionScope } from '#platform/database/transaction-scope';
import { DomainError } from '#shared/domain/domain-error';
import {
  RealtimeAccessDeniedError,
  denyMissingRealtimeScope,
  isRealtimeDenial,
  realtimeObservationFingerprint,
  realtimeScopeVersion,
  type RealtimeCabinetSession,
  type RealtimeControlAdmission,
  type RealtimeControlGrant,
  type RealtimeControlProofs,
  type RealtimeSubscription,
} from '../domain/realtime.js';
import type { HistoryFacade } from './history.js';
import type { ListDialogsOperation } from './list-dialogs.operation.js';
import { deliveryFor, type RealtimeSubscriptionDelivery } from './realtime-worker-source.js';
import type { SessionStateReader } from './session-state.facade.js';

type LocalAuthority = Readonly<{
  tenantId: string;
  proof: unknown;
  continuation: object;
}>;

export class LocalRealtimeAuthority {
  constructor(
    private readonly authentication: LocalAuthenticationFacade,
    private readonly revocation: RevocationFacade,
    private readonly transactions: TransactionRunner,
  ) {}

  async capture(request: AccessContextRequest): Promise<LocalAuthority> {
    const { kind, proof } = request;
    if (kind !== 'local_cookie') throw new RealtimeAccessDeniedError();
    const { tenantId } = this.authentication.resolve(proof);
    const continuation = await this.run({ proof, tenantId }, (scope) =>
      this.revocation.capture(scope, { kind, proof }, 'subscription'),
    );
    return Object.freeze({ tenantId, proof, continuation });
  }

  current<T>(
    authority: LocalAuthority,
    work: (scope: TransactionScope) => Promise<T>,
    mode: LockMode = 'shared',
    subjectId: string | null = null,
  ): Promise<T> {
    return this.run(
      authority,
      async (scope) => {
        await this.revocation.checkpoint(scope, authority.continuation, 'subscription');
        return work(scope);
      },
      mode,
      subjectId,
    );
  }

  retire(authority: LocalAuthority): void {
    this.revocation.retire(authority.continuation);
  }

  private run<T>(
    { tenantId, proof }: Pick<LocalAuthority, 'tenantId' | 'proof'>,
    work: (scope: TransactionScope) => Promise<T>,
    mode: LockMode = 'shared',
    subjectId: string | null = null,
  ): Promise<T> {
    const locks: LockKey[] = [
      { rank: 10, namespace: 'tenant-authority', tenantId, resourceId: tenantId, mode },
    ];
    if (subjectId !== null)
      locks.push({
        rank: 30,
        namespace: 'messaging-subject',
        tenantId,
        resourceId: subjectId,
        mode: 'shared',
      });
    return this.transactions.run(
      { admission: proof, operationId: 'realtime:authority', locks },
      work,
    );
  }
}

type SubscriptionInput = AccessContextRequest & Readonly<{ subjectId: string | null }>;
type Subscription = Readonly<{
  authority: LocalAuthority;
  channel: string;
  accessRevision: string;
  subjectId: string | null;
  observationKey: Buffer;
  initialObservation: string;
  scopeVersion: string | null;
}>;
export class RealtimeSubscriptions {
  private readonly active = new WeakMap<object, Subscription>();

  constructor(
    private readonly authority: LocalRealtimeAuthority,
    private readonly dialogs: ListDialogsOperation,
    private readonly history: HistoryFacade,
  ) {}

  async execute(input: SubscriptionInput): Promise<RealtimeSubscription> {
    const subjectId = input.subjectId;
    const authority = await this.authority.capture(input);
    try {
      const observationKey = randomBytes(32);
      const target = { authority, subjectId, observationKey };
      const { fingerprint, scopeVersion } = await this.observation(target, 'require');
      await this.authority.current(authority, () => Promise.resolve());
      const subscription = Object.freeze({});
      const channel = randomBytes(32).toString('base64url');
      const accessRevision = randomBytes(32).toString('base64url');
      this.active.set(subscription, {
        ...target,
        channel,
        accessRevision,
        initialObservation: fingerprint,
        scopeVersion,
      });
      return Object.freeze({ subscription, channel, accessRevision, recovery: 'resync' });
    } catch (error: unknown) {
      this.authority.retire(authority);
      throw error;
    }
  }

  async confirm(
    subscription: object,
    proof: object,
    states: SessionStateReader,
    onCurrent?: () => void,
  ): Promise<void> {
    await this.withConfirmed(subscription, proof, states, () => Promise.resolve(onCurrent?.()));
  }

  async withConfirmed<T>(
    subscription: object,
    proof: object,
    states: SessionStateReader,
    work: (scope: TransactionScope, delivery: RealtimeSubscriptionDelivery) => Promise<T>,
  ): Promise<T> {
    const entry = this.entry(subscription);
    const { authority, subjectId, scopeVersion } = entry;
    const checkpoint = <R>(accept: (scope: TransactionScope) => Promise<R>) =>
      this.authority.current(
        { ...authority, proof },
        async (scope) => {
          if (subjectId !== null) {
            const state = await states.findCurrent(scope, proof, subjectId);
            if (!state || realtimeScopeVersion(state) !== scopeVersion)
              throw new RealtimeAccessDeniedError();
          }
          this.entry(subscription);
          return accept(scope);
        },
        'shared',
        subjectId,
      );
    if (subjectId !== null) {
      await checkpoint(() => Promise.resolve());
      // Recheck the selected scope after the owning history transaction.
      await this.currentHistory(proof, subjectId, 'require');
    }
    const result = await checkpoint((scope) => work(scope, deliveryFor(scope, entry)));
    this.entry(subscription);
    return result;
  }

  close(subscription: object): void {
    const entry = this.active.get(subscription);
    if (entry === undefined) return;
    this.active.delete(subscription);
    this.authority.retire(entry.authority);
  }

  async current<T>(
    subscription: object,
    work: (scope: TransactionScope, delivery: RealtimeSubscriptionDelivery) => Promise<T>,
  ): Promise<T> {
    const entry = this.entry(subscription);
    const result = await this.authority.current(entry.authority, (scope) => {
      this.entry(subscription);
      return work(scope, deliveryFor(scope, entry));
    });
    this.entry(subscription);
    return result;
  }

  async observe(subscription: object): Promise<string> {
    const entry = this.entry(subscription);
    const { fingerprint } = await this.observation(entry, 'detect_loss');
    await this.checkpoint(subscription);
    return fingerprint;
  }

  async checkpoint(subscription: object): Promise<void> {
    try {
      await this.current(subscription, () => Promise.resolve());
    } catch (error: unknown) {
      this.close(subscription);
      throw error;
    }
  }

  private entry(subscription: object): Subscription {
    const entry = this.active.get(subscription);
    if (entry === undefined) throw new RealtimeAccessDeniedError();
    return entry;
  }

  private async observation(
    {
      authority,
      subjectId,
      observationKey,
    }: Pick<Subscription, 'authority' | 'subjectId' | 'observationKey'>,
    mode: 'require' | 'detect_loss',
  ) {
    const { proof } = authority;
    const list = await this.authority.current(
      authority,
      (scope) =>
        this.dialogs.execute(scope, proof, { mode: 'all', groupIds: [], accountId: null, q: '' }),
      'exclusive',
    );
    const page = subjectId === null ? null : await this.currentHistory(proof, subjectId, mode);
    return {
      fingerprint: realtimeObservationFingerprint(observationKey, list.snapshot.items, page),
      scopeVersion: page && realtimeScopeVersion(page),
    };
  }

  private async currentHistory(proof: unknown, subjectId: string, mode: 'require' | 'detect_loss') {
    try {
      return await this.history.execute(proof, {
        subjectId,
        messenger: null,
        includeCalls: false,
        cursor: null,
        direction: null,
      });
    } catch (error: unknown) {
      if (
        mode === 'detect_loss' &&
        error instanceof DomainError &&
        error.kind === 'not_found' &&
        error.code === 'RESOURCE_UNAVAILABLE'
      )
        return null;
      throw error;
    }
  }
}

export abstract class RealtimeControlSessions {
  abstract verify(headers: LocalMutationHeaders): Promise<RealtimeCabinetSession>;
}

export class RealtimeControl {
  constructor(
    private readonly sessions: RealtimeControlSessions,
    private readonly subscriptions: RealtimeSubscriptions,
    private readonly proofs: RealtimeControlProofs,
    private readonly states: SessionStateReader,
  ) {}

  async subscribe(
    headers: LocalMutationHeaders,
    subjectId: string | null,
    tabProof?: string,
  ): Promise<RealtimeControlGrant> {
    const session = await this.sessions.verify(headers);
    const { proof } = session;
    const subscription = await this.subscriptions
      .execute({ kind: 'local_cookie', proof, subjectId })
      .catch((error: unknown) => denyMissingRealtimeScope(error));
    try {
      await this.subscriptions.confirm(subscription.subscription, proof, this.states);
      const release = () => {
        this.subscriptions.close(subscription.subscription);
      };
      return this.proofs.issue(session, subscription, release, tabProof);
    } catch (error: unknown) {
      this.subscriptions.close(subscription.subscription);
      return denyMissingRealtimeScope(error);
    }
  }

  async resume(
    headers: LocalMutationHeaders,
    token: string,
    admission?: RealtimeControlAdmission,
  ): Promise<RealtimeControlGrant> {
    const session = await this.sessions.verify(headers);
    const tabProof = admission?.tabProof;
    const grant = this.proofs.require(token, session, tabProof);
    let expiresAt: number | undefined;
    try {
      await this.subscriptions.confirm(grant.subscription, session.proof, this.states, () => {
        expiresAt = admission?.admit?.(session, this.proofs.require(token, session, tabProof));
      });
      if (expiresAt !== undefined && !(expiresAt > Date.now() && expiresAt <= grant.expiresAt))
        throw new RealtimeAccessDeniedError();
      return this.proofs.require(token, session, tabProof);
    } catch (error: unknown) {
      if (admission?.admit || isRealtimeDenial(error)) this.proofs.retire(token);
      return denyMissingRealtimeScope(error);
    }
  }
}

export { MessagingRealtimeJournal } from './realtime-worker-source.js';

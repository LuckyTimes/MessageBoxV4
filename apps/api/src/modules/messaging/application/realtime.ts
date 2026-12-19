import type { AccessContextRequest } from '#modules/access';
import type { LocalMutationHeaders } from '#modules/identity';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  LocalRealtimeAuthority,
  type LocalAuthority,
  CabinetRealtimeSubscriptions,
  FullSubscription,
} from './cabinet-realtime-subscriptions.js';
import { randomBytes } from 'node:crypto';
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

export { LocalRealtimeAuthority } from './cabinet-realtime-subscriptions.js';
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
type HistoryMode = 'require' | 'detect_loss';
type ObservationTarget = Pick<Subscription, 'authority' | 'subjectId' | 'observationKey'>;
const noWork = () => Promise.resolve();
export class RealtimeSubscriptions {
  private readonly active = new WeakMap<object, Subscription>();

  constructor(
    private readonly authority: LocalRealtimeAuthority,
    private readonly dialogs: ListDialogsOperation,
    private readonly history: HistoryFacade,
  ) {}

  async execute({ subjectId, ...input }: SubscriptionInput): Promise<RealtimeSubscription> {
    const authority = await this.authority.capture(input);
    try {
      const target = { authority, subjectId, observationKey: randomBytes(32) };
      const { fingerprint, scopeVersion } = await this.observation(target, 'require');
      await this.authority.current(authority, noWork);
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
    const { subjectId, scopeVersion } = this.entry(subscription);
    if (subjectId !== null) {
      await this.withConfirmed(subscription, proof, states, noWork);
      const page = await this.currentHistory(proof, subjectId, 'require');
      if (!page || realtimeScopeVersion(page) !== scopeVersion)
        throw new RealtimeAccessDeniedError();
    }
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
    // Internal storage work needs the live actor and selected scope under T10/T30.
    // History is materialized by observation and by confirm at authorization boundaries.
    const result = await this.authority.current(
      { ...authority, proof },
      async (scope) => {
        if (subjectId !== null) {
          const state =
            proof instanceof FullSubscription
              ? await states.findInContext(scope, await proof.context(scope), subjectId)
              : await states.findCurrent(scope, proof, subjectId);
          if (!state || realtimeScopeVersion(state) !== scopeVersion)
            throw new RealtimeAccessDeniedError();
        }
        this.entry(subscription);
        return work(scope, deliveryFor(scope, entry));
      },
      'shared',
      subjectId,
    );
    this.entry(subscription);
    return result;
  }

  cabinetProof(subscription: object): object | undefined {
    const { proof } = this.entry(subscription).authority;
    return proof instanceof FullSubscription ? proof.read.proof : undefined;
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

  async observe(subscription: object, mode: HistoryMode = 'detect_loss'): Promise<string> {
    const entry = this.entry(subscription);
    const { fingerprint, scopeVersion } = await this.observation(entry, mode);
    if (mode === 'require' && scopeVersion !== entry.scopeVersion)
      throw new RealtimeAccessDeniedError();
    await this.checkpoint(subscription);
    return fingerprint;
  }

  async checkpoint(subscription: object): Promise<void> {
    try {
      await this.current(subscription, noWork);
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

  private async observation(target: ObservationTarget, mode: HistoryMode) {
    const { authority, subjectId, observationKey } = target;
    const { proof } = authority;
    const list = await this.authority.current(
      authority,
      (scope) =>
        this.dialogs.execute(scope, proof instanceof FullSubscription ? proof.read : proof, {
          mode: 'all',
          groupIds: [],
          accountId: null,
          q: '',
        }),
      'exclusive',
    );
    const page = subjectId === null ? null : await this.currentHistory(proof, subjectId, mode);
    return {
      fingerprint: realtimeObservationFingerprint(observationKey, list.snapshot.items, page),
      scopeVersion: page && realtimeScopeVersion(page),
    };
  }

  private async currentHistory(proof: unknown, subjectId: string, mode: HistoryMode) {
    try {
      return await this.history.execute(proof instanceof FullSubscription ? proof.read : proof, {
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
  readonly cabinet = new CabinetRealtimeSubscriptions(this, (token) => {
    this.proofs.retire(token);
  });

  constructor(
    private readonly sessions: RealtimeControlSessions,
    private readonly subscriptions: RealtimeSubscriptions,
    private readonly proofs: RealtimeControlProofs,
    private readonly states: SessionStateReader,
  ) {}

  cabinetProof(subscription: object): object | undefined {
    return this.subscriptions.cabinetProof(subscription);
  }

  async subscribe(
    headers: LocalMutationHeaders,
    subjectId: string | null,
    tabProof?: string,
  ): Promise<RealtimeControlGrant> {
    const session = await this.sessions.verify(headers);
    const { proof } = session;
    const opened = await this.subscriptions
      .execute({
        kind: proof instanceof FullSubscription ? 'full_iframe' : 'local_cookie',
        proof,
        subjectId,
      })
      .catch((error: unknown) => denyMissingRealtimeScope(error));
    const { subscription } = opened;
    try {
      // execute just read the authorized history. Fence that exact version before issuing.
      await this.subscriptions.withConfirmed(subscription, proof, this.states, noWork);
      const release = () => {
        this.cabinet.retire(subscription);
        this.subscriptions.close(subscription);
      };
      return this.proofs.issue(session, opened, release, tabProof);
    } catch (error: unknown) {
      this.subscriptions.close(subscription);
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

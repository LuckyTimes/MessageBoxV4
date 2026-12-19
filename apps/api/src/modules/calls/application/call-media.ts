import { createHash, randomBytes, randomUUID } from 'node:crypto';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  CallConflictError,
  CallDeniedError,
  CallUnavailableError,
} from '../domain/call-control.js';
import {
  stageCallMediaTicket,
  stageCallMediaLease,
  projectCallMediaLease,
  callMediaTicketPattern,
  callMediaTicketTtlMs,
  sameCallMediaTarget,
  sameCallMediaBinding,
  type CallMediaLease,
  type CurrentCallMedia,
  type CallMediaTransport,
  type CallMediaTransportLease,
  type CallMediaLeaseCredential,
  type CallMediaState,
  type CallMediaTarget,
  type CallMediaWrite,
} from '../domain/call-media.js';
import type {
  CallMediaAccess,
  CallMediaAdmission,
  CallMediaLeaseConfirmation,
  CallMediaStore,
  CallMediaTransportAuthority,
  CallMediaUpgradePreparation,
} from './call-media-ports.js';

export {
  CallMediaStore,
  CallMediaTransportAuthority,
  type CallMediaAccess,
  type CallMediaAdmission,
  type CallMediaLeaseConfirmation,
  type CallMediaUpgradePreparation,
} from './call-media-ports.js';

type MediaPorts = Readonly<{
  authority: CallMediaTransportAuthority;
  store: CallMediaStore;
  transport: CallMediaTransport;
}>;

import {
  CallMediaFences,
  type CallMediaTransactions,
  type ControlPorts,
  type MediaTransaction,
} from './call-media-fences.js';
export type { CallMediaTransactions } from './call-media-fences.js';

export class CallMedia {
  private readonly fences: CallMediaFences;

  constructor(
    transactions: CallMediaTransactions,
    private readonly calls: ControlPorts,
    private readonly media: MediaPorts,
  ) {
    this.fences = new CallMediaFences(transactions, calls, media.authority);
  }

  issue(
    input: CallMediaAccess,
    expectedRevision: number,
    admit?: CallMediaAdmission,
  ): Promise<Readonly<{ ticket: string; expires_at: string }>> {
    return this.fences.authorized(
      input,
      async (scope, current) => {
        const { call } = current;
        this.requireRevision(call.revision, expectedRevision, input.transportEpoch === undefined);
        await admit?.(scope, current);
        const ticket = randomBytes(32).toString('base64url');
        const expiresAt = this.calls.clock.now() + callMediaTicketTtlMs;
        await this.save(scope, stageCallMediaTicket(current, digestTicket(ticket), expiresAt));
        return { ticket, expiresAt, authorityUntil: call.leaseUntil };
      },
      ({ ticket, expiresAt, authorityUntil }) => {
        this.requireLive(Math.min(expiresAt, authorityUntil));
        return Object.freeze({ ticket, expires_at: new Date(expiresAt).toISOString() });
      },
    );
  }

  consume(input: CallMediaAccess, ticket: string): Promise<CallMediaTransportLease> {
    if (!callMediaTicketPattern.test(ticket)) return Promise.reject(new CallDeniedError());
    return this.lease(input, {
      kind: 'ticket',
      digest: digestTicket(ticket),
      leaseId: randomUUID(),
    });
  }

  renew(input: CallMediaAccess, leaseId: string): Promise<CallMediaTransportLease> {
    return this.lease(input, { kind: 'lease', leaseId });
  }

  acceptUpgrade(
    input: CallMediaAccess,
    ticket: string,
    prepare: CallMediaUpgradePreparation,
  ): Promise<CallMediaTransportLease> {
    if (!callMediaTicketPattern.test(ticket)) return Promise.reject(new CallDeniedError());
    const digest = digestTicket(ticket);
    return this.fences.authorized(
      input,
      async (scope, current) => {
        const previous = await this.read(scope, current.target);
        const change = stageCallMediaLease(
          current,
          previous,
          {
            kind: 'ticket',
            digest,
            leaseId: randomUUID(),
          },
          this.calls.clock.now(),
        );
        const open = await prepare(scope, current, digest);
        await this.save(scope, change);
        return { change, open };
      },
      ({ change, open }, commit) => this.completeLease(change, commit, 'ticket', open),
    );
  }

  renewIngress(
    access: CallMediaAccess,
    expectedRevision: number,
    ready: (
      scope: TransactionScope,
      current: CurrentCallMedia,
    ) => Promise<CallMediaTransportLease | null>,
    confirm: CallMediaLeaseConfirmation,
  ): Promise<CallMediaTransportLease> {
    return this.fences.authorized(
      access,
      async (scope, current) => {
        this.requireRevision(current.call.revision, expectedRevision, true);
        const previous = await this.read(scope, current.target);
        if (previous?.kind === 'closed') throw new CallDeniedError();
        const lease = await ready(scope, current);
        if (lease === null || !sameCallMediaTarget(current.target, lease.target))
          throw new CallDeniedError();
        const change = stageCallMediaLease(
          current,
          previous,
          {
            kind: 'lease',
            leaseId: lease.leaseId,
          },
          this.calls.clock.now(),
        );
        if (previous?.kind !== 'lease' || previous.expiresAt !== lease.expiresAt)
          throw new CallDeniedError();
        const expiresAt = Math.min(change.next.expiresAt, await confirm(scope, current, lease));
        if (!Number.isSafeInteger(expiresAt)) throw new CallUnavailableError();
        this.requireLive(expiresAt);
        const next = Object.freeze({ ...change.next, expiresAt });
        await this.save(scope, { ...change, next });
        return { next, validUntil: Math.min(change.validUntil, expiresAt) };
      },
      (staged, commit) => this.completeLease(staged, commit, 'lease'),
    );
  }

  requireIngressLease(
    input: CallMediaAccess,
    lease: CallMediaTransportLease,
    admit: CallMediaAdmission,
    effect?: () => void,
  ): Promise<void> {
    return this.fences.authorized(
      input,
      async (scope, current) => {
        const previous = await this.read(scope, current.target);
        if (
          previous?.kind !== 'lease' ||
          !sameCallMediaTarget(current.target, lease.target) ||
          previous.leaseId !== lease.leaseId ||
          !sameCallMediaBinding(previous.binding, current.binding)
        )
          throw new CallDeniedError();
        await admit(scope, current);
        return Math.min(previous.expiresAt, current.call.leaseUntil);
      },
      (expiresAt) => {
        this.requireLive(expiresAt);
        effect?.();
      },
    );
  }

  retireIngressLease(input: CallMediaAccess, lease: CallMediaTransportLease): Promise<void> {
    return this.fences.withFence(
      input,
      lease.target,
      async (scope) => {
        const previous = await this.read(scope, lease.target);
        if (previous?.kind === 'lease' && previous.leaseId === lease.leaseId) {
          await this.save(scope, {
            previous,
            next: Object.freeze({ kind: 'closed', target: lease.target }),
          });
        }
      },
      () => undefined,
    );
  }

  /** Calls-owned terminal cleanup uses service admission and the exact retired epoch, including after user access expires. */
  revoke(serviceAdmission: unknown, retired: CallMediaTarget): Promise<void> {
    const target = Object.freeze({ ...retired });
    return this.fences.withFence(
      { proof: serviceAdmission },
      target,
      async (scope) => {
        if (!(await this.media.authority.verifyCleanup(scope, target, serviceAdmission)))
          throw new CallDeniedError();
        const previous = await this.read(scope, target);
        if (previous?.kind === 'closed') return null;
        await this.save(scope, { previous, next: Object.freeze({ kind: 'closed', target }) });
        return previous?.kind === 'lease' ? projectCallMediaLease(previous) : null;
      },
      (lease) => {
        if (lease !== null) this.close(lease);
      },
    );
  }

  private lease(
    input: CallMediaAccess,
    credential: CallMediaLeaseCredential,
  ): Promise<CallMediaTransportLease> {
    return this.fences.authorized(
      input,
      async (scope, current) => {
        const previous = await this.read(scope, current.target);
        const change = stageCallMediaLease(current, previous, credential, this.calls.clock.now());
        await this.save(scope, change);
        return change;
      },
      (staged, commit) => this.completeLease(staged, commit, credential.kind),
    );
  }

  private async completeLease(
    { next, validUntil }: { next: CallMediaLease; validUntil: number },
    commit: MediaTransaction,
    kind: CallMediaLeaseCredential['kind'],
    open?: (lease: CallMediaTransportLease) => void,
  ): Promise<CallMediaTransportLease> {
    const lease = projectCallMediaLease(next);
    let attempted = false;
    try {
      this.requireLive(validUntil);
      attempted = true;
      if (open !== undefined) open(lease);
      else if (kind === 'ticket') this.media.transport.open(lease);
      else this.media.transport.renew(lease);
      return lease;
    } catch (error) {
      try {
        if (attempted || kind === 'lease') this.close(lease);
      } finally {
        await commit((scope) =>
          this.save(scope, {
            previous: next,
            next: Object.freeze({ kind: 'closed', target: next.target }),
          }),
        );
      }
      if (error instanceof CallDeniedError) throw error;
      throw new CallUnavailableError();
    }
  }

  private requireRevision(actual: number, expected: number, ingress: boolean): void {
    if (actual === expected) return;
    if (ingress) throw new CallConflictError('CALL_VERSION_CONFLICT');
    throw new CallDeniedError();
  }

  private close(lease: CallMediaTransportLease): void {
    try {
      this.media.transport.close(lease);
    } catch {
      throw new CallUnavailableError();
    }
  }

  private async read(
    scope: TransactionScope,
    target: CallMediaTarget,
  ): Promise<CallMediaState | null> {
    const state = await this.media.store.find(scope, target);
    if (state !== null && !sameCallMediaTarget(state.target, target)) throw new CallDeniedError();
    return state;
  }

  private async save(scope: TransactionScope, write: CallMediaWrite): Promise<void> {
    if (write.validUntil !== undefined) this.requireLive(write.validUntil);
    if (!(await this.media.store.compareAndSet(scope, write))) throw new CallDeniedError();
  }

  private requireLive(expiresAt: number): void {
    if (!(expiresAt > this.calls.clock.now())) throw new CallDeniedError();
  }
}

function digestTicket(ticket: string): string {
  return createHash('sha256').update(ticket).digest('hex');
}

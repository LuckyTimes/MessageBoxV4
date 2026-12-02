import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  CallMedia,
  type CallMediaAccess,
  type CallMediaTransactions,
} from '../../src/modules/calls/application/call-media.js';
import {
  CallDeniedError,
  CallUnavailableError,
  prepareCall,
  type CallOwner,
  type CallRecord,
} from '../../src/modules/calls/domain/call-control.js';
import type {
  CallMediaCapability,
  CallMediaState,
  CallMediaTarget,
  CallMediaTransportLease,
} from '../../src/modules/calls/domain/call-media.js';

const owner: CallOwner = {
  tenantId: 'tenant-a',
  actorId: 'actor-a',
  authKind: 'local_cookie',
  loginSessionHash: 'synthetic-session-hash',
  clientInstanceId: 'tab-a',
  authorityStamp: 'revision-a',
  sessionId: 'responsibility-a',
  assignmentVersion: 3,
  dialogGeneration: 5,
  accountGeneration: 7,
};

class MediaFixture {
  readonly user = Object.freeze({});
  readonly service = Object.freeze({});
  readonly states = new Map<string, CallMediaState>();
  readonly events: { kind: string; lease: CallMediaTransportLease }[] = [];
  now = 0;
  openFailure?: typeof CallDeniedError | typeof CallUnavailableError;
  epoch = 'transport-a';
  readonly origin = 'https://calls.example.invalid';
  capability: Partial<CallMediaCapability> = {};
  call: CallRecord = {
    ...prepareCall({
      id: 'call-a',
      accountId: 'account-a',
      subjectId: 'subject-a',
      conversationId: 'dialog-a',
      provider: 'whatsapp',
      owner,
      now: 0,
    }),
    leaseUntil: 90_000,
  };
  private queue = Promise.resolve();
  private beforeWrite: (() => Promise<void>) | undefined;
  private inTransaction = false;

  private readonly runner: CallMediaTransactions = {
    withSessionLocks: (request, work) => {
      const pending = this.queue.then(() =>
        work({
          tenantId: owner.tenantId,
          operationId: request.operationId,
          locks: request.locks,
          signal: new AbortController().signal,
        }),
      );
      this.queue = pending.then(
        () => undefined,
        () => undefined,
      );
      return pending;
    },
    runWithSessionLocks: (handle, _request, work) => {
      const locks = handle.locks.map(({ rank, mode }) => `${rank}/${mode}`);
      assert.equal(locks.join(), '10/shared,20/exclusive,30/exclusive');
      this.inTransaction = true;
      return Promise.resolve()
        .then(() => work(handle))
        .finally(() => {
          this.inTransaction = false;
        });
    },
    assertActive: () => ({ tenantId: owner.tenantId, actorId: owner.actorId }),
    assertSessionActive: () => undefined,
  };

  get target(): CallMediaTarget {
    const { tenantId, subjectId, accountId, conversationId, id: callId } = this.call;
    return { tenantId, subjectId, accountId, conversationId, callId, transportEpoch: this.epoch };
  }

  get access(): CallMediaAccess {
    const { tenantId, actorId, authKind, loginSessionHash } = this.call.owner;
    return {
      proof: this.user,
      tenantId,
      actorId,
      authKind,
      loginSessionHash,
      origin: this.origin,
      transportEpoch: this.epoch,
      context: {
        account_id: this.call.accountId,
        subject_id: this.call.subjectId,
        conversation_id: this.call.conversationId,
        call_id: this.call.id,
        direction: this.call.direction,
        session_id: this.call.owner.sessionId,
        client_instance_id: this.call.owner.clientInstanceId,
        expected_assignment_version: this.call.owner.assignmentVersion,
        dialog_generation: this.call.owner.dialogGeneration,
      },
    };
  }

  readonly media = new CallMedia(
    this.runner,
    {
      authority: {
        require: () => Promise.resolve({ owner: this.call.owner, provider: this.call.provider }),
      },
      clock: { now: () => this.now },
      store: { find: (_scope, id) => Promise.resolve(id === this.call.id ? this.call : null) },
    },
    {
      authority: {
        verifyCleanup: (_scope, _target, proof) => Promise.resolve(proof === this.service),
        current: () =>
          Promise.resolve({
            target: this.target,
            origin: this.origin,
            provider: this.call.provider,
            direction: this.call.direction,
            accountGeneration: this.call.owner.accountGeneration,
            direct: true,
            connected: true,
            supported: true,
            ...this.capability,
          }),
      },
      store: {
        find: (_scope, target) => Promise.resolve(this.states.get(target.transportEpoch) ?? null),
        compareAndSet: async (_scope, { previous, next, validUntil }) => {
          assert.ok(this.inTransaction);
          await this.beforeWrite?.();
          if (next.kind === 'closed' && this.openFailure === CallDeniedError) return false;
          const key = next.target.transportEpoch;
          const current = this.states.get(key) ?? null;
          if (current !== previous || (validUntil !== undefined && this.now >= validUntil))
            return false;
          this.states.set(key, next);
          return true;
        },
      },
      transport: {
        open: this.captureEffect('open'),
        renew: this.captureEffect('renew'),
        close: this.captureEffect('close'),
      },
    },
  );

  private captureEffect(kind: 'open' | 'renew' | 'close') {
    return (lease: CallMediaTransportLease): undefined => {
      assert.equal(this.inTransaction, false);
      this.events.push({ kind, lease });
      if (kind === 'open' && this.openFailure !== undefined)
        throw new Error('synthetic transport fault');
    };
  }

  issue() {
    return this.media.issue(this.access, this.call.revision);
  }

  pauseNextWrite() {
    const waiting = Promise.withResolvers<undefined>();
    const release = Promise.withResolvers<undefined>();
    this.beforeWrite = () => {
      this.beforeWrite = undefined;
      waiting.resolve(undefined);
      return release.promise;
    };
    return { waiting: waiting.promise, resume: release.resolve };
  }
}

async function open(f: MediaFixture): Promise<CallMediaTransportLease> {
  const { ticket } = await f.issue();
  return f.media.consume(f.access, ticket);
}

function denied(work: Promise<unknown>): Promise<void> {
  return expect(work).rejects.toBeInstanceOf(CallDeniedError);
}

describe('Calls media authority', () => {
  let f: MediaFixture;
  beforeEach(() => {
    f = new MediaFixture();
  });

  it('issues only the bounded ticket projection and stores only its digest', async () => {
    const response = await f.issue();
    expect(Object.keys(response)).toEqual(['ticket', 'expires_at']);
    expect(Buffer.from(response.ticket, 'base64url').length).toBe(32);
    expect(Date.parse(response.expires_at)).toBe(30_000);
    const stored = f.states.get(f.epoch);
    expect(stored).toMatchObject({
      digest: createHash('sha256').update(response.ticket).digest('hex'),
    });
    expect(JSON.stringify(stored).includes(response.ticket)).toBe(false);
    await denied(f.issue());
    expect(f.events).toEqual([]);
  });

  it.each<Partial<CallMediaCapability>>([
    { supported: false },
    { supported: null },
    { connected: false },
    { direct: false },
    { direction: 'incoming' },
    { accountGeneration: 99 },
    { provider: 'max' },
    { origin: 'https://other.example.invalid' },
  ])('declines crossed or unavailable media facts %j', async (capability) => {
    f.capability = capability;
    await denied(f.issue());
  });

  it.each<Partial<CallOwner>>([
    { authKind: 'dialog_iframe' },
    { loginSessionHash: 'old-login' },
    { clientInstanceId: 'old-tab' },
    { sessionId: 'old-responsibility' },
    { assignmentVersion: 1 },
    { dialogGeneration: 1 },
    { authorityStamp: 'superseded-scope' },
    { actorId: 'actor-b' },
  ])('denies a ticket across owner change %j', async (change) => {
    const { ticket } = await f.issue();
    f.call = { ...f.call, owner: { ...f.call.owner, ...change } };
    await denied(f.media.consume(f.access, ticket));
  });

  it.each([CallUnavailableError, CallDeniedError])('closes on %s', async (failure) => {
    const { ticket } = await f.issue();
    f.openFailure = failure;
    await expect(f.media.consume(f.access, ticket)).rejects.toBeInstanceOf(failure);
    expect(f.events.map(({ kind }) => kind)).toEqual(['open', 'close']);
    await denied(f.media.consume(f.access, ticket));
  });

  it('allows one concurrent consume before revoke and prevents later effects', async () => {
    const { ticket } = await f.issue();
    const gate = f.pauseNextWrite();
    const first = f.media.consume(f.access, ticket);
    await gate.waiting;
    const replay = denied(f.media.consume(f.access, ticket));
    const revoke = f.media.revoke(f.service, f.target);
    gate.resume(undefined);
    const lease = await first;
    await Promise.all([replay, revoke]);
    await f.media.revoke(f.service, f.target);
    await denied(f.media.renew(f.access, lease.leaseId));
    expect(f.events.map(({ kind }) => kind)).toEqual(['open', 'close']);
  });

  it('prevents consume when revoke enters the fence first', async () => {
    const { ticket } = await f.issue();
    const revoke = f.media.revoke(f.service, f.target);
    await denied(f.media.consume(f.access, ticket));
    await revoke;
    expect(f.events).toEqual([]);
  });

  it('rejects a ticket that expires during atomic consumption', async () => {
    const { ticket } = await f.issue();
    f.now = 29_999;
    const gate = f.pauseNextWrite();
    const outcome = denied(f.media.consume(f.access, ticket));
    await gate.waiting;
    f.now++;
    gate.resume(undefined);
    await outcome;
    expect(f.events).toEqual([]);
  });

  it('uses the owned lease across ordinary call updates and denies it at the expiry boundary', async () => {
    f.call = { ...f.call, direction: 'incoming', state: 'ringing', leaseUntil: 11_000 };
    const lease = await open(f);
    expect(lease).toMatchObject({ direction: 'incoming', expiresAt: 11_000 });
    f.now = 5000;
    f.call = { ...f.call, state: 'active', revision: 2, leaseUntil: 30_000 };
    const extended = await f.media.renew(f.access, lease.leaseId);
    expect(extended).toEqual({ ...lease, expiresAt: 20_000 });
    f.now = 20_000;
    await denied(f.media.renew(f.access, lease.leaseId));
    expect(f.events.map(({ kind }) => kind)).toEqual(['open', 'renew']);
  });

  it('cleans up the exact retired epoch after terminal state and leaves its replacement independent', async () => {
    const oldLease = await open(f);
    f.epoch = 'transport-b';
    const currentLease = await open(f);
    await denied(f.media.revoke(f.service, { ...currentLease.target, tenantId: 'tenant-b' }));
    await denied(f.media.revoke(f.user, currentLease.target));
    f.capability = { connected: false };
    f.call = { ...f.call, state: 'ended' };
    await f.media.revoke(f.service, oldLease.target);
    await f.media.revoke(f.service, oldLease.target);
    expect(f.events.filter(({ kind }) => kind === 'close')).toEqual([
      { kind: 'close', lease: oldLease },
    ]);
  });
});

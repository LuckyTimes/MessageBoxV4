import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { CallMedia, type CallMediaAccess } from '../../src/modules/calls/application/call-media.js';
import { prepareCall, type CallOwner } from '../../src/modules/calls/domain/call-control.js';
import {
  sameCallMediaTarget,
  type CallMediaTarget,
  type CallMediaState,
} from '../../src/modules/calls/domain/call-media.js';
import { PostgresCallMediaStore } from '../../src/modules/calls/infrastructure/call-media-adapter.js';
import type { TransactionRequest } from '../../src/platform/database/transaction-runner.js';
import { mintTestAdmission, type DatabaseFixture } from './database.js';

const origin = 'https://calls.example.invalid';

export class MediaFixture {
  readonly owner: CallOwner = {
    tenantId: randomUUID(),
    actorId: randomUUID(),
    authKind: 'local_cookie',
    loginSessionHash: 'synthetic-login-hash',
    clientInstanceId: randomUUID(),
    authorityStamp: 'synthetic-access-and-group-revision',
    sessionId: randomUUID(),
    assignmentVersion: 3,
    dialogGeneration: 5,
    accountGeneration: 7,
  };
  readonly user = mintTestAdmission(this.owner);
  readonly service = mintTestAdmission({ tenantId: this.owner.tenantId, actorId: randomUUID() });
  readonly store: PostgresCallMediaStore;
  readonly media: CallMedia;
  readonly effects: string[] = [];
  readonly epoch = randomUUID();
  private gate = (): Promise<void> => Promise.resolve();
  call = prepareCall({
    id: randomUUID(),
    accountId: randomUUID(),
    subjectId: randomUUID(),
    conversationId: randomUUID(),
    provider: 'whatsapp',
    owner: this.owner,
    now: Date.now(),
  });

  constructor(readonly db: DatabaseFixture) {
    this.store = new PostgresCallMediaStore(db.runner, db.database);
    this.media = new CallMedia(
      db.runner,
      {
        authority: {
          require: () => Promise.resolve({ owner: this.call.owner, provider: this.call.provider }),
        },
        store: { find: () => Promise.resolve(this.call) },
        clock: { now: () => Date.now() },
      },
      {
        authority: {
          verifyCleanup: async (_scope, target, proof) => {
            await this.gate();
            return proof === this.service && sameCallMediaTarget(target, this.target);
          },
          current: async () => {
            await this.gate();
            const { provider, direction, owner } = this.call;
            return {
              target: this.target,
              provider,
              direction,
              origin,
              accountGeneration: owner.accountGeneration,
              direct: true,
              connected: true,
              supported: true,
            };
          },
        },
        store: this.store,
        transport: {
          open: () => {
            this.effects.push('open');
          },
          renew: () => {
            this.effects.push('renew');
          },
          close: () => {
            this.effects.push('close');
          },
        },
      },
    );
  }

  get target(): CallMediaTarget {
    const { tenantId, accountId, subjectId, conversationId, id } = this.call;
    return {
      tenantId,
      accountId,
      subjectId,
      conversationId,
      callId: id,
      transportEpoch: this.epoch,
    };
  }

  get access(): CallMediaAccess {
    const { accountId, subjectId, conversationId, id, direction, owner } = this.call;
    const { tenantId, actorId, authKind, loginSessionHash } = owner;
    return {
      proof: this.user,
      tenantId,
      actorId,
      authKind,
      loginSessionHash,
      origin,
      transportEpoch: this.epoch,
      context: {
        account_id: accountId,
        subject_id: subjectId,
        conversation_id: conversationId,
        call_id: id,
        direction,
        session_id: owner.sessionId,
        client_instance_id: owner.clientInstanceId,
        expected_assignment_version: owner.assignmentVersion,
        dialog_generation: owner.dialogGeneration,
      },
    };
  }

  request(target = this.target, admission = this.user): TransactionRequest {
    const { tenantId, accountId, subjectId } = target;
    return {
      admission,
      operationId: randomUUID(),
      locks: [
        { rank: 10, namespace: 'tenant-authority', tenantId, resourceId: tenantId, mode: 'shared' },
        {
          rank: 20,
          namespace: 'connections-account',
          tenantId,
          resourceId: accountId,
          mode: 'exclusive',
        },
        {
          rank: 30,
          namespace: 'messaging-subject',
          tenantId,
          resourceId: subjectId,
          mode: 'exclusive',
        },
      ],
    };
  }

  read(): Promise<CallMediaState | null> {
    return this.db.runner.run(this.request(), (scope) => this.store.find(scope, this.target));
  }

  async issued(): Promise<string> {
    const { ticket } = await this.media.issue(this.access, this.call.revision);
    return ticket;
  }

  async requireTicket(): Promise<Extract<CallMediaState, { kind: 'ticket' }>> {
    const state = await this.read();
    if (state?.kind !== 'ticket') throw new Error('Fixture ticket missing');
    return state;
  }

  pauseAuthority(): Readonly<{ entered: Promise<undefined>; release: () => void }> {
    const entered = Promise.withResolvers<undefined>();
    const released = Promise.withResolvers<undefined>();
    this.gate = async () => {
      this.gate = () => Promise.resolve();
      entered.resolve(undefined);
      await released.promise;
    };
    return {
      entered: entered.promise,
      release: () => {
        released.resolve(undefined);
      },
    };
  }
}

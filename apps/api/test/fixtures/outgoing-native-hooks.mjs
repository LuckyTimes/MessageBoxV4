import { OutgoingPayloadRegistration } from '../../dist/modules/messaging/index.js';
import { z } from 'zod';
import { OutgoingCommandRepository } from '../../dist/modules/messaging/application/outgoing-command.repository.js';
import { DialogSessionRepository } from '../../dist/modules/messaging/application/dialog-session.repository.js';
import { OutgoingCommandOperation } from '../../dist/modules/messaging/application/outgoing-command-operation.js';
import { OutgoingCommandPayload } from '../../dist/modules/messaging/application/outgoing-command-payload.js';
import { LocalMutationSessionFacade } from '../../dist/modules/identity/index.js';
import { ProviderReceiptBodies } from '../../dist/modules/provider-receipt-entrypoints/presentation/provider-receipt-body.js';
import { LoginAttemptWritePort } from '../../dist/platform/database/control-write.js';
import {
  TransactionRunner,
  DatabaseUnavailableError,
} from '../../dist/platform/database/transaction-runner.js';
import { OutgoingNativeTrace } from './outgoing-native-trace.mjs';
import { OutgoingNativeRaces, outgoingArm } from './outgoing-native-races.mjs';
import { OutgoingNativePayload, outgoingPayloadControl } from './outgoing-native-payload.mjs';

import {
  OutgoingNativeOwningControl,
  outgoingAccountControl,
} from './outgoing-native-owning-control.mjs';

const proofControl = z.strictObject({
  type: z.literal('proof'),
  mode: z.enum([
    'scope-copy',
    'proof-copy',
    'payload-closed',
    'payload-new-scope',
    'registration-duplicate',
    'omit-message-lock',
  ]),
  cookie: z.string(),
  csrf: z.string(),
  tenantId: z.uuid(),
  actorId: z.uuid(),
  subjectId: z.uuid(),
  accountId: z.uuid(),
});
export const outgoingNativeControl = z.union([
  outgoingArm,
  outgoingAccountControl,
  outgoingPayloadControl,
  proofControl,
  z.strictObject({ type: z.enum(['release', 'reset']) }),
]);
export class OutgoingNativeHooks {
  constructor(app, emit, requests, controlled = true) {
    this.app = app;
    this.emit = emit;
    this.trace = new OutgoingNativeTrace(app, emit, requests);
    this.races = new OutgoingNativeRaces(this.trace, emit);
    this.payload = controlled ? app.get(OutgoingNativePayload, { strict: false }) : null;
    if (this.payload) this.payload.emit = emit;
    this.restores = [];
    this.proofMode = null;
    this.captured = null;
    this.owning = new OutgoingNativeOwningControl(app, emit);
  }
  wrap(owner, method, wrapper) {
    const original = owner[method].bind(owner);
    owner[method] = wrapper(original);
    this.restores.push(() => {
      owner[method] = original;
    });
  }
  install() {
    this.trace.install();
    this.wrap(this.app.get(TransactionRunner), 'run', (original) => async (request, work) => {
      if (this.proofMode === 'omit-message-lock' && request.operationId.startsWith('outgoing:')) {
        this.proofMode = null;
        return original(
          { ...request, locks: request.locks.filter((lock) => lock.rank !== 40) },
          work,
        );
      }
      return original(request, work);
    });
    this.installObservers();
    this.wrap(
      this.app.get(OutgoingCommandRepository),
      'insert',
      (original) => async (scope, input) => {
        await this.races.authorized(scope, 'send');
        return original(scope, input);
      },
    );
    this.wrap(
      this.app.get(DialogSessionRepository),
      'apply',
      (original) => async (scope, change) => {
        await this.races.authorized(scope, change.reason === 'transfer' ? 'transfer' : 'session');
        return original(scope, change);
      },
    );
    this.wrap(this.app.get(OutgoingCommandPayload), 'prepare', (original) => async (...args) => {
      const token = await original(...args);
      this.captured = { scope: args[0], token };
      return token;
    });
    this.wrap(
      this.app.get(OutgoingCommandOperation),
      'execute',
      (original) => async (scope, proof, input) => {
        const mode = this.proofMode;
        this.proofMode = null;
        return original(
          mode === 'scope-copy' ? { ...scope } : scope,
          mode === 'proof-copy' ? { ...proof } : proof,
          input,
        );
      },
    );
    this.races.installResponse(this.app);
  }
  installObservers() {
    this.wrap(
      this.app.get(LoginAttemptWritePort),
      'reserveLoginAttempt',
      (original) =>
        async (input, ...args) => {
          this.emit({ type: 'login-bucket', digest: input.bucketDigest });
          return original(input, ...args);
        },
    );
    this.wrap(this.app.get(ProviderReceiptBodies), 'take', (original) => (request) => {
      const captured = original(request);
      const requestId = this.trace.requests.getStore()?.requestId;
      if (!requestId) throw new Error('Actual receipt HTTP correlation missing');
      this.emit({ type: 'receipt-capture', requestId, count: captured.body.byteLength });
      return captured;
    });
  }
  async dispatch(input) {
    const command = outgoingNativeControl.parse(input);
    if (command.type === 'account-enabled') await this.owning.execute(command);
    else if (command.type === 'arm') this.races.configure(command);
    else if (command.type === 'payload') this.payload?.configure(command);
    else if (command.type === 'release') this.races.release?.();
    else if (command.type === 'reset') this.reset();
    else if (command.mode === 'registration-duplicate') this.probeRegistration();
    else if (
      command.mode === 'scope-copy' ||
      command.mode === 'proof-copy' ||
      command.mode === 'omit-message-lock'
    )
      this.proofMode = command.mode;
    else await this.reusePayload(command);
    this.emit({ type: command.type === 'release' ? 'released' : 'armed' });
  }
  probeRegistration() {
    if (!this.payload) throw new Error('Controlled participant absent');
    try {
      this.app.get(OutgoingPayloadRegistration).register(this.payload);
    } catch (error) {
      if (!(error instanceof DatabaseUnavailableError)) throw error;
      this.emit({ type: 'proof-result', denied: true, code: error.code });
      return;
    }
    this.emit({ type: 'proof-result', denied: false });
  }
  async reusePayload(command) {
    const captured = this.captured;
    if (!captured) throw new Error('No genuine payload receipt captured');
    const payload = this.app.get(OutgoingCommandPayload);
    const validate = async (scope) => {
      this.emit({ type: 'proof-reached' });
      try {
        await payload.revalidate(scope, captured.token);
      } catch (error) {
        if (!(error instanceof DatabaseUnavailableError)) throw error;
        this.emit({ type: 'proof-result', denied: true, code: error.code });
        return;
      }
      this.emit({ type: 'proof-result', denied: false });
    };
    if (command.mode === 'payload-closed') {
      let closed = false;
      try {
        this.trace.registry.entry(captured.scope);
      } catch (error) {
        if (!(error instanceof DatabaseUnavailableError)) throw error;
        closed = true;
      }
      if (!closed || !this.trace.committedOperations.has(captured.scope.operationId))
        throw new Error('Captured outgoing request lacks committed closed scope');
      this.emit({ type: 'proof-closed', operationId: captured.scope.operationId });
      await validate(captured.scope);
    } else await this.inFreshScope(command, validate);
  }
  proofLocks(command, binding) {
    return [
      {
        rank: 10,
        namespace: 'tenant-authority',
        tenantId: binding.tenantId,
        resourceId: binding.tenantId,
        mode: 'shared',
      },
      {
        rank: 20,
        namespace: 'connections-account',
        tenantId: binding.tenantId,
        resourceId: command.accountId,
        mode: 'shared',
      },
      {
        rank: 30,
        namespace: 'messaging-subject',
        tenantId: binding.tenantId,
        resourceId: command.subjectId,
        mode: 'exclusive',
      },
    ];
  }
  async inFreshScope(command, work) {
    const sessions = this.app.get(LocalMutationSessionFacade);
    const intent = await sessions.prepare({
      cookie: command.cookie,
      csrfToken: command.csrf,
      origin: 'https://user-policy.example.invalid',
    });
    try {
      const binding = sessions.resolve(intent);
      if (binding.tenantId !== command.tenantId || binding.actorId !== command.actorId)
        throw new Error('Control tenant mismatch');
      return await this.app.get(TransactionRunner).run(
        {
          admission: sessions.proof(intent),
          operationId: 'outgoing-fixture-proof',
          dbOnlyAttempts: 1,
          locks: this.proofLocks(command, binding),
        },
        async (scope) => {
          await sessions.revalidate(scope, intent);
          const actual = this.trace.facts(scope);
          if (actual.actorId !== binding.actorId || scope.tenantId !== command.tenantId)
            throw new Error('Fresh payload proof identity mismatch');
          this.emit({
            type: 'proof-entered',
            actorId: binding.actorId,
            tenantId: binding.tenantId,
            pid: actual.pid,
          });
          return work(scope);
        },
      );
    } finally {
      sessions.finish(intent);
    }
  }
  reset() {
    this.races.close();
    this.payload?.reset();
    this.proofMode = null;
    this.captured = null;
  }
  close() {
    this.races.close();
    for (const restore of this.restores.reverse()) restore();
    this.payload?.close();
    this.trace.close();
  }
}

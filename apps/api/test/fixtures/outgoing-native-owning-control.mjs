import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { LocalMutationSessionFacade } from '../../dist/modules/identity/index.js';
import { ConnectionFacade } from '../../dist/modules/connections/index.js';
import { TransactionRunner } from '../../dist/platform/database/transaction-runner.js';

export const outgoingAccountControl = z.strictObject({
  type: z.literal('account-enabled'),
  tenantId: z.uuid(),
  actorId: z.uuid(),
  accountId: z.uuid(),
  enabled: z.boolean(),
  cookie: z.string(),
  csrf: z.string(),
});

/** Authenticated owning in-process API; this control is not a production HTTP route. */
export class OutgoingNativeOwningControl {
  constructor(app, emit) {
    this.sessions = app.get(LocalMutationSessionFacade);
    this.runner = app.get(TransactionRunner);
    this.accounts = app.get(ConnectionFacade);
    this.emit = emit;
  }
  locks(command) {
    const tenantId = command.tenantId;
    return [
      {
        rank: 10,
        namespace: 'tenant-authority',
        tenantId,
        resourceId: tenantId,
        mode: 'exclusive',
      },
      {
        rank: 20,
        namespace: 'connections-account',
        tenantId,
        resourceId: command.accountId,
        mode: 'exclusive',
      },
    ];
  }
  async execute(input) {
    const command = outgoingAccountControl.parse(input);
    const intent = await this.sessions.prepare({
      cookie: command.cookie,
      csrfToken: command.csrf,
      origin: 'https://user-policy.example.invalid',
    });
    try {
      const binding = this.sessions.resolve(intent);
      if (binding.tenantId !== command.tenantId || binding.actorId !== command.actorId)
        throw new Error('Owning account control identity mismatch');
      const proof = this.sessions.proof(intent);
      const result = await this.runner.run(
        {
          admission: proof,
          operationId: 'outgoing-fixture-account:' + randomUUID(),
          dbOnlyAttempts: 1,
          locks: this.locks(command),
        },
        (scope) => this.change(scope, intent, proof, command),
      );
      this.emit({ type: 'account-state', ...result });
    } finally {
      this.sessions.finish(intent);
    }
  }
  async change(scope, intent, proof, command) {
    await this.sessions.revalidate(scope, intent);
    const current = await this.accounts.findAdministration(scope, proof, command.accountId);
    if (current === null) throw new Error('Owning account control target absent');
    const changed = await this.accounts.change(scope, proof, command.accountId, {
      kind: 'set_enabled',
      enabled: command.enabled,
      expectedVersion: current.configVersion,
    });
    await this.sessions.revalidate(scope, intent);
    const account = changed.account;
    return Object.freeze({
      changed: changed.changed,
      accountId: account.id,
      configVersion: account.configVersion,
      accountGeneration: account.accountGeneration,
      enabled: account.enabled,
      nativeConnected: account.nativeConnected,
    });
  }
}

import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { ContactBindingFacade } from '../../dist/modules/messaging/index.js';
import { AccessFacade } from '../../dist/modules/access/index.js';
import { LocalMutationSessionFacade } from '../../dist/modules/identity/index.js';
import { TransactionRunner } from '../../dist/platform/database/transaction-runner.js';
import { prepareContactBinding } from '../../dist/modules/messaging/application/contact-binding-command.js';
import { bindingLocks } from '../../dist/modules/messaging/application/contact-binding-transaction.js';
export const bindingScopeCommand = z.strictObject({
  type: z.literal('binding-scope'),
  cookie: z.string(),
  csrf: z.string(),
  mode: z.string(),
  command: z.record(z.string(), z.unknown()),
});
function headers(input) {
  return {
    cookie: input.cookie,
    authorization: undefined,
    origin: 'https://user-policy.example.invalid',
    csrfToken: input.csrf,
  };
}
function mutate(command) {
  command.sourceSubjectId = randomUUID();
  command.idempotencyKey = randomUUID();
  command.expectedSource.version = 999;
  if (command.target.kind === 'new') {
    command.target.displayName = 'changed';
    command.target.phones[0].nested[0] = 'changed';
  }
}
async function live(app, input, execution, work) {
  const mutations = app.get(LocalMutationSessionFacade);
  const intent = await mutations.prepare(headers(input));
  try {
    const binding = mutations.resolve(intent),
      proof = mutations.proof(intent);
    let locks = bindingLocks(binding, execution);
    locks = locks.filter(
      (lock) =>
        !(
          (input.mode === 'missing-account' && lock.rank === 20) ||
          (input.mode === 'missing-source' &&
            lock.resourceId === execution.command.sourceSubjectId) ||
          (input.mode === 'missing-target' && lock.resourceId === execution.targetSubjectId) ||
          (input.mode === 'missing-ledger' && lock.rank === 50)
        ),
    );
    if (input.mode === 'unheld-new')
      locks = locks
        .map((lock) =>
          lock.resourceId === execution.targetSubjectId
            ? { ...lock, resourceId: randomUUID() }
            : lock,
        )
        .sort((a, b) => a.rank - b.rank || a.resourceId.localeCompare(b.resourceId));
    return await app.get(TransactionRunner).run(
      {
        admission: proof,
        operationId: randomUUID(),
        locks,
      },
      async (scope) => {
        const context = await app
          .get(AccessFacade)
          .resolveCurrentContext(scope, { kind: 'local_cookie', proof });
        const result = await work(scope, context);
        await mutations.revalidate(scope, intent);
        return result;
      },
    );
  } finally {
    mutations.finish(intent);
  }
}
async function stale(app, input, execution) {
  let oldScope, oldContext;
  await live(app, { ...input, mode: 'full' }, execution, async (scope, context) => {
    oldScope = scope;
    oldContext = context;
  });
  const facade = app.get(ContactBindingFacade);
  if (input.mode === 'closed') return facade.executeInScope(oldScope, oldContext, execution);
  return live(app, input, execution, (scope) =>
    facade.executeInScope(scope, oldContext, execution),
  );
}
async function execute(app, input) {
  const command = structuredClone(input.command);
  const facade = app.get(ContactBindingFacade);
  if (input.mode === 'normal-immutable') {
    const originalHeaders = headers(input);
    const pending = facade.execute(originalHeaders, command);
    mutate(command);
    originalHeaders.cookie = '';
    originalHeaders.csrfToken = '';
    originalHeaders.origin = 'https://changed.example.invalid';
    return pending;
  }
  const execution = prepareContactBinding(command);
  if (input.mode === 'closed' || input.mode === 'old-context') return stale(app, input, execution);
  const result = await live(app, input, execution, (scope, context) => {
    const selectedScope = input.mode === 'copied-scope' ? { ...scope } : scope;
    const selectedContext = input.mode === 'copied-context' ? { ...context } : context;
    const mutable = { ...execution, command: structuredClone(execution.command) };
    const pending = facade.executeInScope(selectedScope, selectedContext, mutable);
    if (input.mode === 'immutable') mutate(mutable.command);
    return pending;
  });
  if (input.mode === 'new-replay') {
    const replay = await live(app, input, execution, (scope, context) =>
      facade.executeInScope(scope, context, execution),
    );
    if (
      result.status !== 'bound' ||
      replay.status !== 'bound' ||
      JSON.stringify(result.outcome) !== JSON.stringify(replay.outcome)
    )
      throw new Error('Actual fresh-scope replay outcome mismatch');
  }
  return result;
}
export async function runBindingScope(app, input, emit) {
  try {
    const result = await execute(app, input);
    emit({
      type: 'binding_scope',
      status: 'found',
      count: result.status === 'bound' ? 1 : 0,
      messageId: result.status === 'bound' ? result.outcome.targetSubjectId : undefined,
    });
  } catch (error) {
    emit({ type: 'binding_scope', status: 'rejected', errorCode: error.code ?? error.name });
  }
}

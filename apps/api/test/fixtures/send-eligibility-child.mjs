import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import {
  AccessFacade,
  AccessReadFacade,
  SendEligibilityFacade,
  SendAccountFactsRegistration,
} from '../../dist/modules/access/index.js';
import { SendAccountFactsRegistry } from '../../dist/modules/access/application/send-account-facts.registry.js';
import { CurrentSendAccounts } from '../../dist/modules/connections/infrastructure/current-send-accounts.js';
import {
  LocalCookieAuthenticationFacade,
  LocalAuthenticationFacade,
} from '../../dist/modules/identity/index.js';
import { TransactionRunner } from '../../dist/platform/database/transaction-runner.js';
import { DomainError } from '../../dist/shared/domain/domain-error.js';
const subject = z.strictObject({
  tenantId: z.string(),
  subjectId: z.string(),
  kind: z.enum(['contact', 'conversation']),
  currentGroupId: z.string().nullable(),
  conversationAccountGroupIds: z.array(z.string()),
});
const linked = z.strictObject({
  tenantId: z.string(),
  subjectId: z.string(),
  conversationId: z.string(),
  accountId: z.string(),
});
const responsibility = z.strictObject({
  tenantId: z.string(),
  subjectId: z.string(),
  ownerId: z.string(),
  isActive: z.boolean(),
});
export const eligibilityCommand = z.strictObject({
  type: z.literal('eligibility'),
  cookie: z.string(),
  input: z.discriminatedUnion('operation', [
    z.strictObject({ operation: z.literal('candidates'), accountIds: z.array(z.string()) }),
    z.strictObject({ operation: z.literal('immutable'), accountIds: z.array(z.string()) }),
    z.strictObject({
      operation: z.literal('replyPolicy'),
      data: z.strictObject({
        subjectFacts: subject,
        linkedAccount: linked,
        originalReplyFacts: linked.nullable(),
        activeResponsibility: responsibility.nullable(),
      }),
    }),
    z.strictObject({
      operation: z.literal('guard'),
      guard: z.enum([
        'closed',
        'unregistered',
        'foreign-facts',
        'missing-lock',
        'full',
        'dialog',
        'database-error',
        'duplicate-registration',
        'fake-context',
      ]),
      accountIds: z.array(z.string()),
    }),
  ]),
});
function plan(binding, ids, missing) {
  const locks = [
    {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: binding.tenantId,
      resourceId: binding.tenantId,
      mode: 'shared',
    },
  ];
  if (!missing)
    for (const id of [...new Set(ids.map((id) => id.toLowerCase()))].sort())
      locks.push({
        rank: 20,
        namespace: 'connections-account',
        tenantId: binding.tenantId,
        resourceId: id,
        mode: 'shared',
      });
  return locks;
}
async function guard(app, scope, state, kind) {
  const facade = app.get(SendEligibilityFacade),
    input = { accountIds: state.ids };
  if (kind === 'unregistered') return new SendAccountFactsRegistry().find(scope, input);
  if (kind === 'foreign-facts') {
    const registry = new SendAccountFactsRegistry();
    registry.registerProducer({
      find: () =>
        Promise.resolve([
          {
            tenantId: randomUUID(),
            accountId: state.ids[0],
            enabled: true,
            archived: false,
            nativeConnected: true,
          },
        ]),
    });
    return registry.find(scope, input);
  }
  if (kind === 'duplicate-registration')
    return app.get(SendAccountFactsRegistration).registerProducer(app.get(CurrentSendAccounts));
  if (kind === 'full' || kind === 'dialog')
    return app.get(AccessFacade).resolveCurrentContext(scope, {
      kind: kind === 'full' ? 'full_iframe' : 'dialog_iframe',
      proof: state.proof,
    });
  if (kind === 'fake-context') return facade.candidates(scope, Object.freeze({}), input);
  if (kind === 'database-error') return ownerLookupFailure(app, scope, state.context, state.ids);
  return facade.candidates(scope, state.context, input);
}
async function ownerLookupFailure(app, scope, context, ids) {
  const owner = app.get(CurrentSendAccounts),
    connect = owner.connection;
  owner.connection = (checkedScope, checkedIds) => {
    const db = connect.call(owner, checkedScope, checkedIds);
    if (checkedScope !== scope) return db;
    return { select: (fields) => db.select({ ...fields, fixtureSqlFault: sql`1/0` }) };
  };
  try {
    return await app.get(SendEligibilityFacade).candidates(scope, context, { accountIds: ids });
  } finally {
    owner.connection = connect;
  }
}
async function perform(app, scope, state, input) {
  const facade = app.get(SendEligibilityFacade);
  if (input.operation === 'replyPolicy')
    return facade.replyPolicy(scope, state.context, input.data);
  if (input.operation === 'guard') return guard(app, scope, state, input.guard);
  if (input.operation === 'immutable') {
    const pending = facade.candidates(scope, state.context, { accountIds: input.accountIds });
    input.accountIds.splice(0, input.accountIds.length, randomUUID());
    return pending;
  }
  const result = await facade.candidates(scope, state.context, { accountIds: input.accountIds });
  const reads = app.get(AccessReadFacade),
    read = await reads.create(scope, state.context);
  const checked = await reads.revalidate(scope, read);
  return { ...result, readAccountIds: checked.permittedAccountIds };
}
function observeOwnerBatches(app, emit) {
  const registry = app.get(SendAccountFactsRegistry),
    read = registry.find;
  registry.find = async (scope, input) => {
    const result = await read.call(registry, scope, input);
    emit({
      type: 'bulk',
      stage: 'send-owner',
      count: input.accountIds.length,
      ranks: scope.locks.map((lock) => lock.rank),
    });
    return result;
  };
  return () => {
    registry.find = read;
  };
}
export async function runEligibility(app, _hooks, command, emit) {
  const restore = observeOwnerBatches(app, emit);
  try {
    const proof = await app.get(LocalCookieAuthenticationFacade).verify({ cookie: command.cookie });
    const binding = app.get(LocalAuthenticationFacade).resolve(proof),
      input = command.input;
    const ids =
      input.operation === 'replyPolicy'
        ? [input.data.linkedAccount.accountId]
        : [...input.accountIds];
    let closed = null;
    let result = await app.get(TransactionRunner).run(
      {
        admission: proof,
        operationId: randomUUID(),
        locks: plan(binding, ids, input.operation === 'guard' && input.guard === 'missing-lock'),
      },
      async (scope) => {
        const context = await app
          .get(AccessFacade)
          .resolveCurrentContext(scope, { kind: 'local_cookie', proof });
        if (input.operation === 'guard' && input.guard === 'closed') {
          closed = { scope, context };
          return null;
        }
        return perform(app, scope, { context, proof, ids }, input);
      },
    );
    if (closed)
      result = await app
        .get(SendEligibilityFacade)
        .candidates(closed.scope, closed.context, { accountIds: ids });
    emit({ type: 'eligibility', status: 'found', ...result });
  } catch (error) {
    emit({
      type: 'eligibility',
      status: 'rejected',
      errorCode: error instanceof DomainError ? error.code : 'DEPENDENCY_UNAVAILABLE',
    });
  } finally {
    restore();
  }
}

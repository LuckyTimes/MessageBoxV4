import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { ChannelConsentFacade } from '../../dist/modules/messaging/index.js';
import { AccessFacade } from '../../dist/modules/access/index.js';
import {
  LocalCookieAuthenticationFacade,
  LocalAuthenticationFacade,
} from '../../dist/modules/identity/index.js';
import { TransactionRunner } from '../../dist/platform/database/transaction-runner.js';
import { DomainError } from '../../dist/shared/domain/domain-error.js';
const selection = z.strictObject({
  subjectId: z.uuid(),
  expectedAssignmentVersion: z.int().nonnegative(),
  expectedGeneration: z.int().nonnegative(),
  expectedSessionId: z.uuid(),
  conversationId: z.uuid(),
  accountId: z.uuid(),
  consentId: z.uuid().optional(),
  consentVersion: z.int().positive().optional(),
});
export const channelConsentCommand = z.strictObject({
  type: z.literal('channel-consent'),
  cookie: z.string(),
  input: z.strictObject({
    selection,
    mode: z
      .enum([
        'current',
        'missing-account-lock',
        'missing-subject-lock',
        'closed-scope',
        'copied-context',
        'copied-scope',
        'mutated-input',
      ])
      .default('current'),
  }),
});
function locks(binding, input) {
  const result = [
    {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: binding.tenantId,
      resourceId: binding.tenantId,
      mode: 'shared',
    },
  ];
  if (input.mode !== 'missing-account-lock')
    result.push({
      rank: 20,
      namespace: 'connections-account',
      tenantId: binding.tenantId,
      resourceId: input.selection.accountId,
      mode: 'shared',
    });
  if (input.mode !== 'missing-subject-lock')
    result.push({
      rank: 30,
      namespace: 'messaging-subject',
      tenantId: binding.tenantId,
      resourceId: input.selection.subjectId,
      mode: 'exclusive',
    });
  return result;
}
async function perform(app, scope, context, input) {
  const facade = app.get(ChannelConsentFacade);
  if (input.mode === 'copied-context')
    return facade.requireCurrent(scope, Object.freeze({ ...context }), input.selection);
  if (input.mode === 'copied-scope')
    return facade.requireCurrent(Object.freeze({ ...scope }), context, input.selection);
  if (input.mode === 'mutated-input') {
    const captured = { ...input.selection };
    const pending = facade.requireCurrent(scope, context, captured);
    captured.accountId = randomUUID();
    captured.subjectId = randomUUID();
    captured.consentId = randomUUID();
    return pending;
  }
  return facade.requireCurrent(scope, context, input.selection);
}
export async function runChannelConsent(app, command, emit) {
  let ranks = [];
  try {
    const proof = await app.get(LocalCookieAuthenticationFacade).verify({ cookie: command.cookie });
    const binding = app.get(LocalAuthenticationFacade).resolve(proof);
    const runner = app.get(TransactionRunner);
    const request = {
      admission: proof,
      operationId: 'fixture:channel-consent',
      locks: locks(binding, command.input),
    };
    const bound = await runner.run(request, async (scope) => {
      const context = await app
        .get(AccessFacade)
        .resolveCurrentContext(scope, { kind: 'local_cookie', proof });
      ranks = scope.locks.map((key) => key.rank);
      if (command.input.mode === 'closed-scope') return { scope, context };
      await perform(app, scope, context, command.input);
      return null;
    });
    if (bound !== null) await perform(app, bound.scope, bound.context, command.input);
    emit({ type: 'channel_consent', status: 'found', ranks });
  } catch (error) {
    if (!(error instanceof DomainError)) {
      emit({ type: 'fatal', stage: 'channel-consent' });
      return;
    }
    emit({ type: 'channel_consent', status: 'rejected', errorCode: error.code, ranks });
  }
}

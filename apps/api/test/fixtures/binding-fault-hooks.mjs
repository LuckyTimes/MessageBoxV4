import { TransactionRunner } from '../../dist/platform/database/transaction-runner.js';
import { LocalAuthenticationFacade } from '../../dist/modules/identity/index.js';
import { DatabaseRuntime } from '../../dist/platform/database/database.module.js';
import { AuditFacade } from '../../dist/modules/audit/index.js';
function text(value) {
  return typeof value === 'string' ? value : value?.text;
}
const points = [
  ['session-binding-contact', 'insert into "messaging"."contacts"', 'actual-037-contact-insert'],
  ['session-binding-messages', 'update "messaging"."messages"', 'actual-037-message-move'],
  ['session-binding-media', 'update "media"."attachments"', 'actual-037-media-relocation'],
  [
    'session-binding-ledger',
    'insert into "messaging"."dialog_commands"',
    'actual-037-ledger-insert',
  ],
  [
    'session-binding-intent',
    'insert into "messaging"."change_intents"',
    'actual-037-intent-insert',
  ],
  ['session-binding-audit', 'insert into "audit"."events"', 'actual-037-audit-insert'],
];
async function nativeFailure(hooks, checkout, observation) {
  const { args, result, query } = observation;
  if (hooks.arm?.checkout !== checkout || hooks.arm.faultConsumed) return;
  const statement = text(args[0])?.toLowerCase();
  const selected = points.find(
    ([mode, prefix]) => hooks.arm.mode === mode && statement?.startsWith(prefix),
  );
  if (!selected) return;
  if (result.rowCount < 1) throw new Error('Actual binding fault statement had no effect');
  hooks.arm.faultConsumed = true;
  hooks.emit({ type: 'staged', stage: selected[2], count: result.rowCount });
  await query.call(checkout.client, 'SELECT 1/0');
}
export function installBindingFaultHooks(app, hooks) {
  installDiscovery(app, hooks);
  const pool = app.get(DatabaseRuntime).pool,
    original = pool.withContext;
  pool.withContext = (checkout, work) => {
    const query = checkout.client.query;
    checkout.client.query = async (...args) => {
      const result = await query.apply(checkout.client, args);
      await nativeFailure(hooks, checkout, { args, result, query });
      return result;
    };
    return original.call(pool, checkout, work).finally(() => {
      checkout.client.query = query;
    });
  };
  const audit = app.get(AuditFacade),
    execute = audit.execute;
  audit.execute = async (scope, binding, event) => {
    const result = await execute.call(audit, scope, binding, event);
    if (hooks.arm?.scope === scope && hooks.arm.mode === 'session-binding-audit')
      hooks.emit({ type: 'staged', stage: 'actual-037-audit-' + result });
    return result;
  };
}
function installDiscovery(app, hooks) {
  const runner = app.get(TransactionRunner),
    run = runner.run;
  runner.run = async (options, work) => {
    if (
      !options.operationId.startsWith('bind-plan:') ||
      hooks.arm?.mode !== 'session-binding-replan'
    )
      return run.call(runner, options, work);
    const binding = app.get(LocalAuthenticationFacade).resolve(options.admission);
    const selected =
      binding.tenantId === hooks.arm.tenantId && binding.actorId === hooks.arm.actorId;
    const result = await run.call(runner, options, work);
    if (!selected) return result;
    hooks.arm.discoveryCount = (hooks.arm.discoveryCount ?? 0) + 1;
    hooks.emit({
      type: 'discovered',
      stage: 'actual-037-readonly-discovery-committed',
      count: hooks.arm.discoveryCount,
      messageId: result,
    });
    if (hooks.arm.discoveryCount <= 2) {
      hooks.arm.paused = true;
      await hooks.pause('actual-037-discovery-return-after-commit');
    }
    return result;
  };
}

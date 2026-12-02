import { DialogTransferOperation } from '../../dist/modules/messaging/application/dialog-transfer-operation.js';
import { ChannelConsentOperation } from '../../dist/modules/messaging/application/channel-consent-operation.js';
import { DialogTransferFacade } from '../../dist/modules/messaging/index.js';
import { CommitUnknownError } from '../../dist/platform/database/transaction-runner.js';
export function installTransferSessionBridge(app, hooks) {
  for (const token of [DialogTransferOperation, ChannelConsentOperation])
    installOperation(app.get(token), hooks);
  installResponse(app.get(DialogTransferFacade), hooks);
}
function installOperation(target, hooks) {
  const original = target.execute;
  target.execute = async (scope, proof, command) => {
    if (hooks.selected(scope, command.subjectId)) hooks.arm.checkout = hooks.context.getStore();
    const result = await original.call(target, scope, proof, command);
    if (!hooks.selected(scope, command.subjectId)) return result;
    hooks.arm.scope = scope;
    hooks.emit({ type: 'staged', stage: 'actual-036-command-staged' });
    if (hooks.arm.mode === 'session-command-pause' && !hooks.arm.paused) {
      hooks.arm.paused = true;
      await hooks.pauseInScope(scope, 'command-before-commit');
    }
    return result;
  };
}
function installResponse(target, hooks) {
  const original = target.execute;
  target.execute = async (headers, command) => {
    const result = await original.call(target, headers, command);
    if (hooks.arm?.targetId !== command.subjectId || hooks.arm.mode !== 'session-lost-response')
      return result;
    hooks.arm.mode = 'consumed';
    hooks.emit({ type: 'staged', stage: 'known-committed-036-synthetic-response-failure' });
    throw new CommitUnknownError();
  };
}

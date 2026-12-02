import { sql } from 'drizzle-orm';
import {
  ContactBindingOperation,
  BindingPlanChangedError,
} from '../../dist/modules/messaging/application/contact-binding-operation.js';
import { ContactBindingRepository } from '../../dist/modules/messaging/application/contact-binding.js';
import { CreateContactOperation } from '../../dist/modules/messaging/application/create-contact.operation.js';
import { ContactBindingFacade } from '../../dist/modules/messaging/index.js';
import { CommitUnknownError } from '../../dist/platform/database/transaction-runner.js';

export function installBindingSessionBridge(app, hooks) {
  const operation = app.get(ContactBindingOperation),
    execute = operation.execute;
  operation.execute = async (scope, context, input) => {
    const selected = hooks.selected(scope, input.command.sourceSubjectId);
    if (selected) {
      hooks.arm.checkout = hooks.context.getStore();
      hooks.arm.scope = scope;
    }
    let result;
    try {
      result = await execute.call(operation, scope, context, input);
    } catch (error) {
      if (selected && error instanceof BindingPlanChangedError)
        hooks.emit({ type: 'staged', stage: 'actual-037-binding-plan-changed' });
      throw error;
    }
    if (selected) {
      hooks.arm.scope = scope;
      hooks.arm.bindingCompleted = true;
      hooks.emit({ type: 'staged', stage: 'actual-037-bind-command-staged' });
      if (
        (hooks.arm.mode === 'session-command-pause' && !hooks.arm.paused) ||
        (hooks.arm.mode === 'session-binding-replan' && !hooks.arm.mainHeld)
      ) {
        hooks.arm.mainHeld = true;
        hooks.arm.paused = true;
        await hooks.pauseInScope(scope, 'binding-before-commit');
      }
    }
    return result;
  };
  installCreation(app, hooks);
  installApply(app, hooks);
  installResponse(app, hooks);
}
function installCreation(app, hooks) {
  const target = app.get(CreateContactOperation),
    original = target.executeBinding;
  target.executeBinding = async (scope, context, input) => {
    const result = await original.call(target, scope, context, input);
    if (hooks.arm?.scope === scope && hooks.arm.mode === 'session-close-sql') {
      hooks.emit({ type: 'staged', stage: 'actual-037-new-contact-inserted' });
      await hooks.database(scope).execute(sql`SELECT 1/0`);
    }
    return result;
  };
}
function installApply(app, hooks) {
  const target = app.get(ContactBindingRepository),
    original = target.apply;
  target.apply = async (scope, input) => {
    const result = await original.call(target, scope, input);
    if (
      hooks.selected(scope, input.execution.command.sourceSubjectId) &&
      hooks.arm.mode === 'session-pending-sql'
    ) {
      hooks.emit({ type: 'staged', stage: 'actual-037-route-message-media-snapshots-updated' });
      await hooks.database(scope).execute(sql`SELECT 1/0`);
    }
    return result;
  };
}
function installResponse(app, hooks) {
  const target = app.get(ContactBindingFacade),
    original = target.execute;
  target.execute = async (headers, command) => {
    const result = await original.call(target, headers, command);
    if (
      hooks.arm?.targetId === command.sourceSubjectId &&
      hooks.arm.bindingCompleted &&
      hooks.arm.mode === 'session-lost-response'
    ) {
      hooks.arm.mode = 'consumed';
      hooks.emit({ type: 'staged', stage: 'known-committed-037-synthetic-response-failure' });
      throw new CommitUnknownError();
    }
    return result;
  };
}

import { DeleteGroupOperation } from '../../dist/modules/administration/application/delete-group.operation.js';
import { GroupReferencesFacade } from '../../dist/modules/messaging/index.js';
import { GroupCatalogRepository } from '../../dist/modules/access/application/groups-policy.js';
import { ContactRepository } from '../../dist/modules/messaging/application/contact.repository.js';
export function installGroupDeletionHooks(hooks) {
  hooks.afterSql(GroupCatalogRepository, 'delete', 'delete-sql');
  const refs = hooks.app.get(GroupReferencesFacade),
    check = refs.assertUnreferenced;
  refs.assertUnreferenced = async (scope, input) => {
    await check.call(refs, scope, input);
    if (hooks.arm?.mode === 'delete-references' && hooks.active(scope)) {
      hooks.emit({ type: 'staged', stage: 'delete-reference-check' });
      await hooks.pause('paused');
    }
  };
  const operation = hooks.app.get(DeleteGroupOperation),
    execute = operation.execute;
  operation.execute = async (scope, ...args) => {
    const result = await execute.call(operation, scope, ...args);
    if (hooks.arm?.mode === 'delete-final-csrf' && hooks.active(scope)) {
      hooks.arm.scope = scope;
      hooks.emit({ type: 'staged', stage: 'delete-business-audit' });
    }
    return result;
  };
  const contacts = hooks.app.get(ContactRepository),
    create = contacts.create;
  contacts.create = async (scope, input) => {
    const result = await create.call(contacts, scope, input);
    if (hooks.arm?.mode === 'delete-new-reference' && hooks.arm.tenantId === scope.tenantId) {
      // Real creator already asserted its T10S and T30X and validated Access catalog.
      hooks.emit({ type: 'staged', stage: 'reference-created' });
      await hooks.pause('paused');
    }
    return result;
  };
}

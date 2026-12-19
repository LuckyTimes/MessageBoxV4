import { Injectable } from '@nestjs/common';
import type { CabinetState } from '#modules/integrations';
import { workspaceRead } from './private-delivery-credentials.js';
import { AccessFacade, AccessReadFacade, GroupsCatalogFacade } from '#modules/access';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  DialogListReader,
  DialogListAccessDeniedError,
  type DialogListQuery,
  type DialogListRead,
} from './dialog-list.js';

function cabinetCursorScope(session: CabinetState): string {
  return JSON.stringify([
    'full_iframe',
    session.integrationId,
    session.integrationRevision,
    session.mappingId,
    session.mappingRevision,
    session.lineageId,
    session.lineageGeneration,
    session.id,
    session.local.role,
  ]);
}

@Injectable()
export class ListDialogsOperation {
  constructor(
    private readonly access: AccessFacade,
    private readonly reads: AccessReadFacade,
    private readonly dialogs: DialogListReader,
    private readonly groups: GroupsCatalogFacade,
  ) {}

  async execute(
    scope: TransactionScope,
    credential: unknown,
    query: DialogListQuery,
  ): Promise<DialogListRead & { readonly cursorScope: string | null }> {
    const read = workspaceRead(credential);
    const { kind, proof } = read;
    const context = await this.access.resolveCurrentContext(scope, { kind, proof });
    const plan = await this.reads.create(scope, context);
    if (query.groupIds.length > 0) {
      const { isTenantAdmin } = await this.reads.revalidate(scope, plan);
      if (isTenantAdmin) await this.validateAdminGroups(scope, context, query.groupIds);
    }
    const snapshot = await this.dialogs.snapshot(scope, plan, query);
    const authority = await this.reads.revalidate(scope, plan);
    const cursorScope =
      read.kind === 'full_iframe' ? cabinetCursorScope(await read.current(scope)) : null;
    return Object.freeze({ snapshot, plan, authority, cursorScope });
  }

  async revalidate(scope: TransactionScope, plan: unknown): Promise<void> {
    await this.reads.revalidate(scope, plan);
  }

  private async validateAdminGroups(
    scope: TransactionScope,
    context: unknown,
    requested: readonly string[],
  ): Promise<void> {
    const permission = await this.access.authorizeAdministration(scope, context, {
      operation: 'group_list',
      targetUserIds: [],
    });
    const available = await this.groups.list(scope, permission);
    const ids = new Set(available.map((group) => group.id));
    if (requested.some((id) => !ids.has(id))) throw new DialogListAccessDeniedError();
  }
}

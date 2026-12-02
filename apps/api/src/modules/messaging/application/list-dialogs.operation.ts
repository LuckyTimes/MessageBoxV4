import { Injectable } from '@nestjs/common';
import { AccessFacade, AccessReadFacade, GroupsCatalogFacade } from '#modules/access';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  DialogListReader,
  DialogListAccessDeniedError,
  type DialogListQuery,
  type DialogListRead,
} from './dialog-list.js';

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
    proof: unknown,
    query: DialogListQuery,
  ): Promise<DialogListRead> {
    const context = await this.access.resolveCurrentContext(scope, { kind: 'local_cookie', proof });
    const plan = await this.reads.create(scope, context);
    if (query.groupIds.length > 0) {
      const { isTenantAdmin } = await this.reads.revalidate(scope, plan);
      if (isTenantAdmin) await this.validateAdminGroups(scope, context, query.groupIds);
    }
    const snapshot = await this.dialogs.snapshot(scope, plan, query);
    const authority = await this.reads.revalidate(scope, plan);
    return Object.freeze({ snapshot, plan, authority });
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

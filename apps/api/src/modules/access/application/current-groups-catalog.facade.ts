import { Injectable } from '@nestjs/common';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  AccessFacade,
  AccessDeniedError,
  type AccessAdministrationOperation,
} from './access-policy.js';
import { AccessRecordIds, GroupCatalogRepository } from './groups-policy.js';
import {
  GroupsCatalogFacade,
  type DeleteCatalogGroup,
  type CatalogGroup,
  type CatalogGroupChange,
  type CreateCatalogGroup,
  type RenameCatalogGroup,
} from './groups-catalog.facade.js';

@Injectable()
export class CurrentGroupsCatalogFacade extends GroupsCatalogFacade {
  constructor(
    private readonly access: AccessFacade,
    private readonly catalog: GroupCatalogRepository,
    private readonly ids: AccessRecordIds,
  ) {
    super();
  }

  async list(scope: TransactionScope, permission: unknown): Promise<readonly CatalogGroup[]> {
    await this.requirePermission(scope, permission, 'group_list');
    return this.catalog.list(scope);
  }
  async create(
    scope: TransactionScope,
    permission: unknown,
    input: CreateCatalogGroup,
  ): Promise<CatalogGroup> {
    const snapshot = Object.freeze({ name: input.name });
    await this.requirePermission(scope, permission, 'group_create');
    return this.catalog.create(scope, {
      ...snapshot,
      id: this.ids.next(),
      eventId: this.ids.next(),
    });
  }
  async rename(
    scope: TransactionScope,
    permission: unknown,
    input: RenameCatalogGroup,
  ): Promise<CatalogGroupChange> {
    const snapshot = Object.freeze({
      id: input.id,
      name: input.name,
      expectedVersion: input.expectedVersion,
    });
    await this.requirePermission(scope, permission, 'group_rename');
    return this.catalog.rename(scope, { ...snapshot, eventId: this.ids.next() });
  }
  async preflightDelete(
    scope: TransactionScope,
    permission: unknown,
    input: DeleteCatalogGroup,
  ): Promise<void> {
    const snapshot = Object.freeze({ ...input });
    await this.requirePermission(scope, permission, 'group_delete');
    await this.catalog.preflightDelete(scope, snapshot);
  }
  async delete(
    scope: TransactionScope,
    permission: unknown,
    input: DeleteCatalogGroup,
  ): Promise<CatalogGroup> {
    const snapshot = Object.freeze({ ...input });
    await this.requirePermission(scope, permission, 'group_delete');
    return this.catalog.delete(scope, { ...snapshot, eventId: this.ids.next() });
  }
  private async requirePermission(
    scope: TransactionScope,
    permission: unknown,
    operation: AccessAdministrationOperation,
  ): Promise<void> {
    const current = await this.access.revalidateAdministration(scope, permission);
    if (
      current.tenantId !== scope.tenantId ||
      current.operation !== operation ||
      current.targets.length !== 0
    ) {
      throw new AccessDeniedError();
    }
  }
}

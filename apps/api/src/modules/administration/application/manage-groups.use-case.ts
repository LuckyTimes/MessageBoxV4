import { Injectable } from '@nestjs/common';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  AccessFacade,
  GroupsCatalogFacade,
  type CatalogGroup,
  type CatalogGroupChange,
} from '#modules/access';

export type ManageGroupsCommand =
  | { readonly operation: 'group_list' }
  | { readonly operation: 'group_create'; readonly name: string }
  | {
      readonly operation: 'group_rename';
      readonly id: string;
      readonly name: string;
      readonly expectedVersion: number;
    };

export type ManageGroupsResult =
  | { readonly operation: 'group_list'; readonly groups: readonly CatalogGroup[] }
  | { readonly operation: 'group_create'; readonly group: CatalogGroup }
  | ({ readonly operation: 'group_rename' } & CatalogGroupChange);

/** Runs inside the caller's admitted transaction; Access revalidates before catalog storage. */
@Injectable()
export class ManageGroupsUseCase {
  constructor(
    private readonly access: AccessFacade,
    private readonly catalog: GroupsCatalogFacade,
  ) {}

  async execute(
    scope: TransactionScope,
    context: unknown,
    command: ManageGroupsCommand,
  ): Promise<ManageGroupsResult> {
    const snapshot = Object.freeze({ ...command });
    const permission = await this.access.authorizeAdministration(scope, context, {
      operation: snapshot.operation,
      targetUserIds: [],
    });
    switch (snapshot.operation) {
      case 'group_list':
        return {
          operation: snapshot.operation,
          groups: await this.catalog.list(scope, permission),
        };
      case 'group_create':
        return {
          operation: snapshot.operation,
          group: await this.catalog.create(scope, permission, snapshot),
        };
      case 'group_rename':
        return {
          operation: snapshot.operation,
          ...(await this.catalog.rename(scope, permission, snapshot)),
        };
    }
  }
}

import type { TransactionScope } from '#platform/database/transaction-scope';

export interface CatalogGroup {
  readonly id: string;
  readonly name: string;
  readonly configVersion: number;
}
export interface CreateCatalogGroup {
  readonly name: string;
}
export interface RenameCatalogGroup extends CreateCatalogGroup {
  readonly id: string;
  readonly expectedVersion: number;
}
export interface DeleteCatalogGroup {
  readonly id: string;
  readonly expectedVersion: number;
}
export interface CatalogGroupChange {
  readonly changed: boolean;
  readonly group: CatalogGroup;
}

/** Cross-module catalog operations require a current opaque administration permission. */
export abstract class GroupsCatalogFacade {
  /** Own Access checks only. Caller must execute the complete trusted Administration deletion workflow. */
  abstract preflightDelete(
    scope: TransactionScope,
    permission: unknown,
    input: DeleteCatalogGroup,
  ): Promise<void>;
  abstract delete(
    scope: TransactionScope,
    permission: unknown,
    input: DeleteCatalogGroup,
  ): Promise<CatalogGroup>;
  abstract list(scope: TransactionScope, permission: unknown): Promise<readonly CatalogGroup[]>;
  abstract create(
    scope: TransactionScope,
    permission: unknown,
    input: CreateCatalogGroup,
  ): Promise<CatalogGroup>;
  abstract rename(
    scope: TransactionScope,
    permission: unknown,
    input: RenameCatalogGroup,
  ): Promise<CatalogGroupChange>;
}

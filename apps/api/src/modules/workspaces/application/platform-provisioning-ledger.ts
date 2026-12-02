import type { PlatformControlScope } from '#platform/database/platform-control';

export interface ProvisioningLedgerStatements {
  readonly reserve: string;
  readonly read: string;
  readonly complete: string;
}
export interface ProvisionWorkspaceInput {
  readonly intentKey: string;
  readonly workspaceName: string;
  readonly ownerEmail: string;
  readonly ownerName: string;
  readonly password: string;
}
export interface ProvisionWorkspaceOutcome {
  readonly operationId: string;
  readonly tenantId: string;
  readonly ownerId: string;
  readonly state: 'reserved' | 'completed';
}
export abstract class WorkspacesProvisioningFacade {
  abstract reserve(scope: PlatformControlScope, input: ProvisionWorkspaceInput): Promise<void>;
  abstract prepare(
    scope: PlatformControlScope,
    input: ProvisionWorkspaceInput,
  ): Promise<ProvisionWorkspaceOutcome>;
  abstract complete(
    scope: PlatformControlScope,
    input: ProvisionWorkspaceInput,
  ): Promise<ProvisionWorkspaceOutcome>;
}

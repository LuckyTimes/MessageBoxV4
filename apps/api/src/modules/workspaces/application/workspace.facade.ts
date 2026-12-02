import type { ProvisioningCompletion } from '#platform/database/platform-provisioning';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type { WorkspaceLifecycleSnapshot } from '../domain/workspace-lifecycle.entity.js';

export type ActiveWorkspace = Readonly<{
  tenantId: string;
  namespaceId: string;
  lifecycleRevision: number;
}>;
export type WorkspaceStateChange = Readonly<{
  targetState: 'active' | 'suspended';
  expectedLifecycleRevision: number;
}>;
export type WorkspacePreparation = Readonly<{ displayName: string }>;
export type WorkspaceActivation = Readonly<{
  ownerReceipt: ProvisioningCompletion;
  accessReceipt: ProvisioningCompletion;
}>;
export abstract class WorkspaceFacade {
  abstract prepareInactive(
    scope: TransactionScope,
    input: WorkspacePreparation,
  ): Promise<WorkspaceLifecycleSnapshot>;
  abstract activateProvisioning(
    scope: TransactionScope,
    input: WorkspaceActivation,
  ): Promise<WorkspaceLifecycleSnapshot>;
  abstract requireActive(scope: TransactionScope): Promise<ActiveWorkspace>;
  abstract getLifecycle(scope: TransactionScope): Promise<WorkspaceLifecycleSnapshot>;
  abstract changeState(
    scope: TransactionScope,
    input: WorkspaceStateChange,
  ): Promise<Readonly<{ workspace: WorkspaceLifecycleSnapshot; changed: boolean }>>;
}

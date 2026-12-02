import type { TransactionScope, TrustedTenantBinding } from '#platform/database/transaction-scope';
import { WorkspaceLifecycle } from '../domain/workspace-lifecycle.entity.js';

export abstract class WorkspaceLifecycleRepository {
  abstract find(
    scope: TransactionScope,
    binding: TrustedTenantBinding,
  ): Promise<WorkspaceLifecycle | null>;
  abstract prepare(
    scope: TransactionScope,
    binding: TrustedTenantBinding,
    workspace: WorkspaceLifecycle,
  ): Promise<WorkspaceLifecycle>;
  abstract save(
    scope: TransactionScope,
    binding: TrustedTenantBinding,
    change: Readonly<{ workspace: WorkspaceLifecycle; expectedRevision: number }>,
  ): Promise<void>;
}

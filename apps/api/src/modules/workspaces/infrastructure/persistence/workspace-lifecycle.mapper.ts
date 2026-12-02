import { WorkspaceLifecycle } from '../../domain/workspace-lifecycle.entity.js';
import { WorkspaceLifecycleInvalidError } from '../../domain/workspace-lifecycle.errors.js';
import type { workspaceLifecycleTable } from './workspace-lifecycle.table.js';

type WorkspaceRow = typeof workspaceLifecycleTable.$inferSelect;
export function restoreWorkspace(row: WorkspaceRow): WorkspaceLifecycle {
  if (row.state !== 'provisioning' && row.state !== 'active' && row.state !== 'suspended') {
    throw new WorkspaceLifecycleInvalidError();
  }
  return WorkspaceLifecycle.restore({
    id: row.id,
    provisioningOperationId: row.provisioningOperationId,
    displayName: row.displayName,
    state: row.state,
    lifecycleRevision: row.lifecycleRevision,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  });
}

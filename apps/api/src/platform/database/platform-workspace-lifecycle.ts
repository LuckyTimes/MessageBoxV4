import type { PlatformControlScope } from './platform-control.js';
import type { TransactionScope } from './transaction-scope.js';

export type PlatformWorkspaceOperation = 'workspace_lifecycle_read' | 'workspace_suspend' | 'workspace_resume';
export type PlatformWorkspaceInvocation = Readonly<{ admission: unknown; tenantId: string; operation: PlatformWorkspaceOperation }>;
export abstract class PlatformWorkspaceLifecycleWorkflow {
  abstract resolve(intent: unknown): PlatformWorkspaceInvocation;
  abstract authorize(control: PlatformControlScope, intent: unknown): Promise<void>;
  abstract apply(control: PlatformControlScope, tenant: TransactionScope, intent: unknown): Promise<void>;
}
export abstract class PlatformWorkspaceLifecycleRegistration {
  abstract registerWorkflow(workflow: PlatformWorkspaceLifecycleWorkflow): void;
}
export abstract class PlatformWorkspaceLifecyclePort {
  abstract execute(intent: unknown, signal?: AbortSignal): Promise<void>;
}
export abstract class PlatformWorkspaceLifecycleScopePort {
  abstract requireLifecycle(scope: TransactionScope): Readonly<{ tenantId: string; principalId: string; operation: PlatformWorkspaceOperation }>;
}

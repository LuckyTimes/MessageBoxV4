import { Injectable } from '@nestjs/common';
import {
  ProvisioningCompletionPort,
  type ProvisioningCompletion,
  type ProvisioningTenant,
} from '#platform/database/platform-provisioning';
import { PlatformWorkspaceLifecycleScopePort } from '#platform/database/platform-workspace-lifecycle';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { WorkspaceUnavailableError } from '../domain/workspace-lifecycle.errors.js';

@Injectable()
export class WorkspaceAuthorityFacade {
  constructor(
    private readonly completion: ProvisioningCompletionPort,
    private readonly lifecycle: PlatformWorkspaceLifecycleScopePort,
  ) {}
  requireProvisioning(
    scope: TransactionScope,
  ): ProvisioningTenant & Readonly<{ principalId: string }> {
    return this.completion.requireProvisioning(scope);
  }
  requirePair(
    scope: TransactionScope,
    owner: ProvisioningCompletion,
    access: ProvisioningCompletion,
  ): Promise<void> {
    return this.completion.requirePair(scope, owner, access);
  }
  requireStateChange(scope: TransactionScope, targetState: 'active' | 'suspended'): void {
    const authority = this.lifecycle.requireLifecycle(scope);
    const operation = targetState === 'active' ? 'workspace_resume' : 'workspace_suspend';
    if (authority.tenantId !== scope.tenantId || authority.operation !== operation) {
      throw new WorkspaceUnavailableError();
    }
  }
}

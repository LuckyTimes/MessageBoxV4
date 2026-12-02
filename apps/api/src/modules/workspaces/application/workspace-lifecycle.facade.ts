import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { AuditFacade, type AuditEvent } from '#modules/audit';
import { WorkspaceAuthorityFacade } from './workspace-authority.facade.js';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type {
  TransactionScope,
  TrustedTenantBinding,
  LockMode,
} from '#platform/database/transaction-scope';
import { WorkspaceLifecycle } from '../domain/workspace-lifecycle.entity.js';
import type { WorkspaceLifecycleSnapshot } from '../domain/workspace-lifecycle.entity.js';
import { WorkspaceLifecycleRepository } from './workspace-lifecycle.repository.js';
import { WorkspaceUnavailableError } from '../domain/workspace-lifecycle.errors.js';
import {
  WorkspaceFacade,
  type WorkspaceStateChange,
  type ActiveWorkspace,
  type WorkspacePreparation,
  type WorkspaceActivation,
} from './workspace.facade.js';

@Injectable()
export class WorkspaceLifecycleFacade extends WorkspaceFacade {
  constructor(
    private readonly runner: TransactionRunner,
    private readonly repository: WorkspaceLifecycleRepository,
    private readonly audit: AuditFacade,
    private readonly completion: WorkspaceAuthorityFacade,
  ) {
    super();
  }

  private binding(scope: TransactionScope, mode: LockMode): TrustedTenantBinding {
    return this.runner.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode,
    });
  }

  private async load(
    scope: TransactionScope,
    binding: TrustedTenantBinding,
  ): Promise<WorkspaceLifecycle> {
    const workspace = await this.repository.find(scope, binding);
    if (!workspace) throw new WorkspaceUnavailableError();
    return workspace;
  }

  async prepareInactive(
    scope: TransactionScope,
    input: WorkspacePreparation,
  ): Promise<WorkspaceLifecycleSnapshot> {
    const authority = this.completion.requireProvisioning(scope);
    const binding = this.binding(scope, 'exclusive');
    if (authority.tenantId !== binding.tenantId || authority.principalId !== binding.actorId) {
      throw new WorkspaceUnavailableError();
    }
    const prepared = WorkspaceLifecycle.prepare({
      id: authority.tenantId,
      provisioningOperationId: authority.operationId,
      displayName: input.displayName,
      now: new Date().toISOString(),
    });
    const workspace = await this.repository.prepare(scope, binding, prepared);
    this.completion.requireProvisioning(scope);
    this.binding(scope, 'exclusive');
    if (workspace.snapshot().state !== 'provisioning') throw new WorkspaceUnavailableError();
    return workspace.snapshot();
  }

  async activateProvisioning(
    scope: TransactionScope,
    input: WorkspaceActivation,
  ): Promise<WorkspaceLifecycleSnapshot> {
    await this.completion.requirePair(scope, input.ownerReceipt, input.accessReceipt);
    const authority = this.completion.requireProvisioning(scope);
    const binding = this.binding(scope, 'exclusive');
    if (authority.tenantId !== binding.tenantId || authority.principalId !== binding.actorId) {
      throw new WorkspaceUnavailableError();
    }
    const before = await this.load(scope, binding);
    this.completion.requireProvisioning(scope);
    this.binding(scope, 'exclusive');
    if (!before.matchesProvisioning(authority.tenantId, authority.operationId)) {
      throw new WorkspaceUnavailableError();
    }
    const after = before.activateProvisioning(new Date().toISOString());
    await this.repository.save(scope, binding, {
      workspace: after,
      expectedRevision: before.snapshot().lifecycleRevision,
    });
    await this.record(scope, binding, 'workspace.provision');
    this.completion.requireProvisioning(scope);
    this.binding(scope, 'exclusive');
    return after.snapshot();
  }

  async requireActive(scope: TransactionScope): Promise<ActiveWorkspace> {
    const binding = this.binding(scope, 'shared');
    const workspace = await this.load(scope, binding);
    this.binding(scope, 'shared');
    workspace.requireActive();
    return {
      tenantId: scope.tenantId,
      namespaceId: scope.tenantId,
      lifecycleRevision: workspace.snapshot().lifecycleRevision,
    };
  }

  async getLifecycle(scope: TransactionScope): Promise<WorkspaceLifecycleSnapshot> {
    const workspace = await this.load(scope, this.binding(scope, 'shared'));
    this.binding(scope, 'shared');
    return workspace.snapshot();
  }

  async changeState(
    scope: TransactionScope,
    input: WorkspaceStateChange,
  ): Promise<Readonly<{ workspace: WorkspaceLifecycleSnapshot; changed: boolean }>> {
    const command = Object.freeze({ ...input });
    this.completion.requireStateChange(scope, command.targetState);
    const binding = this.binding(scope, 'exclusive');
    const before = await this.load(scope, binding);
    this.binding(scope, 'exclusive');
    const after = before.changeState({ ...command, now: new Date().toISOString() });
    if (after === before) return { workspace: before.snapshot(), changed: false };
    await this.repository.save(scope, binding, {
      workspace: after,
      expectedRevision: before.snapshot().lifecycleRevision,
    });
    await this.record(
      scope,
      binding,
      command.targetState === 'active' ? 'workspace.resume' : 'workspace.suspend',
    );
    this.binding(scope, 'exclusive');
    return { workspace: after.snapshot(), changed: true };
  }

  private async record(
    scope: TransactionScope,
    binding: TrustedTenantBinding,
    action: AuditEvent['action'],
  ): Promise<void> {
    const outcome = await this.audit.execute(scope, binding, {
      schemaVersion: 1,
      id: randomUUID(),
      tenantId: binding.tenantId,
      actorId: binding.actorId,
      entityId: binding.tenantId,
      correlationId: randomUUID(),
      occurredAt: new Date().toISOString(),
      action,
      level: 'info',
      outcome: 'staged',
      reason: 'none',
    });
    if (outcome === 'invalid_input' || outcome === 'conflict')
      throw new WorkspaceUnavailableError();
  }
}

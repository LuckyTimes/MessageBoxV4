import { randomUUID } from 'node:crypto';
import { workspacePrivacyIntents } from './realtime-receipts.table.js';
import { Inject, Injectable } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import type { TransactionScope, TrustedTenantBinding } from '#platform/database/transaction-scope';
import { DATABASE, TenantDatabase } from '#platform/database/transaction';
import { WorkspaceLifecycleRepository } from '../../application/workspace-lifecycle.repository.js';
import { WorkspaceLifecycle } from '../../domain/workspace-lifecycle.entity.js';
import {
  WorkspaceUnavailableError,
  WorkspaceVersionConflictError,
} from '../../domain/workspace-lifecycle.errors.js';
import { workspaceLifecycleTable } from './workspace-lifecycle.table.js';
import { restoreWorkspace } from './workspace-lifecycle.mapper.js';

@Injectable()
export class DrizzleWorkspaceLifecycleRepository extends WorkspaceLifecycleRepository {
  constructor(@Inject(DATABASE) private readonly database: TenantDatabase) {
    super();
  }

  async find(
    scope: TransactionScope,
    binding: TrustedTenantBinding,
  ): Promise<WorkspaceLifecycle | null> {
    const rows = await this.database
      .resolve(scope, binding)
      .select()
      .from(workspaceLifecycleTable)
      .where(eq(workspaceLifecycleTable.id, binding.tenantId))
      .limit(1);
    const row = rows[0];
    return row ? restoreWorkspace(row) : null;
  }

  async prepare(
    scope: TransactionScope,
    binding: TrustedTenantBinding,
    workspace: WorkspaceLifecycle,
  ): Promise<WorkspaceLifecycle> {
    const value = workspace.snapshot();
    if (
      value.id !== binding.tenantId ||
      value.displayName === null ||
      value.state !== 'provisioning' ||
      value.lifecycleRevision !== 1
    ) {
      throw new WorkspaceUnavailableError();
    }
    await this.database
      .resolve(scope, binding)
      .insert(workspaceLifecycleTable)
      .values({
        ...value,
        createdAt: new Date(value.createdAt),
        updatedAt: new Date(value.updatedAt),
      })
      .onConflictDoNothing();
    const current = await this.find(scope, binding);
    if (
      !current?.matchesProvisioning(value.id, value.provisioningOperationId) ||
      current.snapshot().displayName !== value.displayName
    ) {
      throw new WorkspaceVersionConflictError();
    }
    return current;
  }

  async save(
    scope: TransactionScope,
    binding: TrustedTenantBinding,
    change: Readonly<{ workspace: WorkspaceLifecycle; expectedRevision: number }>,
  ): Promise<void> {
    const value = change.workspace.snapshot();
    if (value.id !== binding.tenantId) throw new WorkspaceUnavailableError();
    const rows = await this.database
      .resolve(scope, binding)
      .update(workspaceLifecycleTable)
      .set({
        state: value.state,
        lifecycleRevision: value.lifecycleRevision,
        updatedAt: new Date(value.updatedAt),
      })
      .where(
        and(
          eq(workspaceLifecycleTable.id, binding.tenantId),
          eq(workspaceLifecycleTable.provisioningOperationId, value.provisioningOperationId),
          eq(workspaceLifecycleTable.lifecycleRevision, change.expectedRevision),
        ),
      )
      .returning({ id: workspaceLifecycleTable.id });
    if (rows.length !== 1) throw new WorkspaceVersionConflictError();
    await this.database.resolve(scope, binding).insert(workspacePrivacyIntents).values({
      id: randomUUID(),
      tenantId: value.id,
      lifecycleRevision: value.lifecycleRevision,
    });
  }
}

import { Module } from '@nestjs/common';
import { WorkspaceAuthorityFacade } from './application/workspace-authority.facade.js';
import { ConfigModule } from '#platform/config/config.module';
import { DatabaseModule } from '#platform/database/database.module';
import { AuditModule } from '#modules/audit';
import { WorkspaceFacade } from './application/workspace.facade.js';
import { WorkspaceLifecycleFacade } from './application/workspace-lifecycle.facade.js';
import { WorkspaceLifecycleRepository } from './application/workspace-lifecycle.repository.js';
import { DrizzleWorkspaceLifecycleRepository } from './infrastructure/persistence/drizzle-workspace-lifecycle.repository.js';

import { WorkspacesProvisioningFacade } from './application/platform-provisioning-ledger.js';
import { PlatformProvisioningLedgerAdapter } from './infrastructure/platform-provisioning-adapter.js';

import { WorkspacePrivacyIntents } from './application/privacy-intents.facade.js';
import { PostgresWorkspacePrivacyIntents } from './infrastructure/privacy-intents.adapter.js';
@Module({
  imports: [DatabaseModule, AuditModule, ConfigModule],
  providers: [
    { provide: WorkspacePrivacyIntents, useClass: PostgresWorkspacePrivacyIntents },
    WorkspaceAuthorityFacade,
    { provide: WorkspacesProvisioningFacade, useClass: PlatformProvisioningLedgerAdapter },
    { provide: WorkspaceLifecycleRepository, useClass: DrizzleWorkspaceLifecycleRepository },
    { provide: WorkspaceFacade, useClass: WorkspaceLifecycleFacade },
  ],
  exports: [WorkspacePrivacyIntents, WorkspaceFacade, WorkspacesProvisioningFacade],
})
export class WorkspacesModule {}

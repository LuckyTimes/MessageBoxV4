import { IntegrationsModule } from '#modules/integrations';
import {
  IntegrationAdministrationAuthority,
  IntegrationAdministrationUseCase,
} from './application/integration-admin.js';
import { IntegrationAdminController } from './presentation/integration-admin.controller.js';
import { ProviderAccountStopUseCase } from './application/provider-account-stop.use-case.js';
import {
  ProviderAccountLifecycleUseCase,
  ProviderAccountLifecycleOperation,
} from './application/provider-account-lifecycle.use-case.js';
import {
  ProviderAccountAdministrationUseCase,
  ProviderAccountAdministrationQueries,
} from './application/provider-account-administration.use-case.js';
import { ProviderAccountsController } from './presentation/provider-accounts.controller.js';
import { MessagingModule } from '#modules/messaging';
import { DeleteGroupController } from './presentation/delete-group.controller.js';
import { DeleteGroupOperation } from './application/delete-group.operation.js';
import { DeleteGroupUseCase } from './application/delete-group.use-case.js';
import { AccountGroupPolicyController } from './presentation/account-group-policy.controller.js';
import {
  AccountGroupPolicyQuery,
  AccountGroupPolicyHttpUseCase,
} from './application/manage-account-groups.use-case.js';
import { AccountGroupPolicyOperation } from './application/account-group-policy.operation.js';
import { AccountGroupPolicyEffects } from './application/account-group-policy-changes.js';
import { ConnectionsModule } from '#modules/connections';
import { UserPolicyAccountFacts } from './application/user-policy-account-facts.js';
import { UserGroupPolicyController } from './presentation/user-group-policy.controller.js';
import {
  UserGroupPolicyChanges,
  UserGroupPolicyCommands,
  UserGroupPolicyQuery,
  UserGroupPolicyHttpUseCase,
} from './application/manage-user-group-policy.use-case.js';
import { TenantAdminOverviewOperation } from './application/tenant-admin-overview.operation.js';
import { TenantAdminOverviewUseCase } from './application/tenant-admin-overview.use-case.js';
import { TenantAuditCursor } from './application/tenant-audit.cursor.js';
import { EncryptedTenantAuditCursor } from './infrastructure/tenant-audit-cursor.adapter.js';
import { ListTenantAuditOperation } from './application/list-tenant-audit.operation.js';
import { ListTenantAuditUseCase } from './application/list-tenant-audit.use-case.js';
import { TenantAdminController } from './presentation/tenant-admin.controller.js';
import { RevocationController } from './presentation/revocation.controller.js';
import { RevokeAccessUseCase } from './application/revoke-access.use-case.js';
import { CurrentRevocationUseCase } from './application/current-revocation.use-case.js';
import {
  RevocationHttpUseCase,
  RevocationRouting,
} from './application/revocation-http.use-case.js';
import { SelfMembershipWorkflow } from './application/self-membership-workflow.js';
import {
  SelfMembershipMutationUseCase,
  SelfMembershipRegistration,
} from './application/self-membership-mutation.use-case.js';
import { MembershipMutationRouting } from './application/membership-mutation-routing.js';
import {
  ListMembershipsUseCase,
  ListMembershipsQuery,
} from './application/list-memberships.use-case.js';
import { GroupsController } from './presentation/groups.controller.js';
import { GroupsHttpCommands, GroupsHttpUseCase } from './application/groups-http.use-case.js';
import {
  ManageWorkspaceLifecycleWorkflow,
  ManageWorkspaceLifecycleRegistration,
  ManageWorkspaceLifecycleUseCase,
} from './application/manage-workspace-lifecycle.use-case.js';
import { WorkspaceLifecycleController } from './presentation/workspace-lifecycle.controller.js';
import { AuditModule } from '#modules/audit';
import { WorkspacesModule } from '#modules/workspaces';
import { ConfigModule } from '#platform/config/config.module';
import {
  MembershipCommands,
  MembershipHttpUseCase,
} from './application/membership-http.use-case.js';
import { MembershipsController } from './presentation/memberships.controller.js';
import {
  ProvisionWorkspaceWorkflow,
  ProvisionWorkspaceRegistration,
  ProvisionWorkspaceUseCase,
} from './application/provision-workspace.use-case.js';
import { PlatformProvisioningController } from './presentation/platform-provisioning.controller.js';
import { CreateMembershipUseCase } from './application/create-membership.use-case.js';
import { Module } from '@nestjs/common';
import { DatabaseModule } from '#platform/database/database.module';
import { IdentityModule } from '#modules/identity';
import { AccessModule } from '#modules/access';
import { ManageMembershipUseCase } from './application/manage-membership.use-case.js';
import { ManageGroupsUseCase } from './application/manage-groups.use-case.js';
@Module({
  imports: [
    IntegrationsModule,
    MessagingModule,
    ConnectionsModule,
    AuditModule,
    WorkspacesModule,
    ConfigModule,
    DatabaseModule,
    IdentityModule,
    AccessModule,
  ],
  controllers: [
    IntegrationAdminController,
    ProviderAccountsController,
    DeleteGroupController,
    AccountGroupPolicyController,
    UserGroupPolicyController,
    TenantAdminController,
    RevocationController,
    GroupsController,
    WorkspaceLifecycleController,
    MembershipsController,
    PlatformProvisioningController,
  ],
  providers: [
    IntegrationAdministrationAuthority,
    IntegrationAdministrationUseCase,
    ProviderAccountStopUseCase,
    ProviderAccountLifecycleUseCase,
    ProviderAccountLifecycleOperation,
    ProviderAccountAdministrationUseCase,
    ProviderAccountAdministrationQueries,
    DeleteGroupOperation,
    DeleteGroupUseCase,
    AccountGroupPolicyQuery,
    AccountGroupPolicyHttpUseCase,
    AccountGroupPolicyOperation,
    AccountGroupPolicyEffects,
    UserPolicyAccountFacts,
    UserGroupPolicyChanges,
    UserGroupPolicyCommands,
    UserGroupPolicyQuery,
    UserGroupPolicyHttpUseCase,
    TenantAdminOverviewOperation,
    TenantAdminOverviewUseCase,
    ListTenantAuditOperation,
    ListTenantAuditUseCase,
    { provide: TenantAuditCursor, useClass: EncryptedTenantAuditCursor },
    RevokeAccessUseCase,
    CurrentRevocationUseCase,
    RevocationHttpUseCase,
    RevocationRouting,
    ListMembershipsUseCase,
    ListMembershipsQuery,
    GroupsHttpCommands,
    GroupsHttpUseCase,
    ManageWorkspaceLifecycleWorkflow,
    ManageWorkspaceLifecycleRegistration,
    ManageWorkspaceLifecycleUseCase,
    SelfMembershipWorkflow,
    SelfMembershipRegistration,
    SelfMembershipMutationUseCase,
    MembershipMutationRouting,
    MembershipCommands,
    MembershipHttpUseCase,
    ProvisionWorkspaceWorkflow,
    ProvisionWorkspaceRegistration,
    ProvisionWorkspaceUseCase,
    CreateMembershipUseCase,
    ManageMembershipUseCase,
    ManageGroupsUseCase,
  ],
  exports: [ManageMembershipUseCase, ManageGroupsUseCase],
})
export class AdministrationModule {}

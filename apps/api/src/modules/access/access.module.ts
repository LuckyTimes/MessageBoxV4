import {
  NativeInboundServiceFacade,
  CurrentNativeInboundService,
} from './application/native-inbound-service.facade.js';
import {
  OriginalSessionSendFacade,
  CurrentOriginalSessionSend,
} from './application/original-session-send.facade.js';
import {
  CurrentOriginalSessionReconciliation,
  OriginalSessionReconciliationFacade,
  OriginalSessionReconciliationRegistration,
} from './application/original-session-reconciliation.facade.js';
import { IntegrationsModule } from '#modules/integrations';
import { AccessAuthentication } from './application/access-authentication.js';
import { SubscriptionAuthorityReader } from './application/revocation.js';
import { IntegrationRevocationAuthority } from './infrastructure/integration-revocation-authority.js';
import { CurrentIntegrationRevocation } from './infrastructure/integration-revocation-adapter.js';
import {
  IntegrationRevocationFacade,
  IntegrationRevocationRegistration,
} from './application/revocation.js';
import {
  HistoryReadAuthorityFacade,
  HistoryReadResourceRegistration,
} from './application/history-read-authority.js';
import { CurrentHistoryReadAuthority } from './infrastructure/history-read-authority.adapter.js';
import { SendEligibilityFactsReader } from './application/send-eligibility-facts.js';
import { CurrentSendEligibilityFacade } from './application/current-send-eligibility.facade.js';
import { SendEligibilityFacade } from './application/send-eligibility.facade.js';
import { SendAccountFactsRegistry } from './application/send-account-facts.registry.js';
import { SendAccountFactsRegistration } from './application/send-eligibility.facade.js';
import { AccountGroupPolicyFacade } from './application/account-group-policy.facade.js';
import { CurrentAccountGroupPolicyFacade } from './application/current-account-group-policy.facade.js';
import { AccountGroupPolicyChanges } from './application/account-group-policy-changes.js';
import { AccountGroupPolicyStateReader } from './application/account-group-policy-state.js';
import { DrizzleAccountGroupPolicyStateReader } from './infrastructure/persistence/account-group-policy.reader.js';
import { UserGroupPolicyFacade } from './application/user-group-policy.facade.js';
import { CurrentUserGroupPolicyFacade } from './application/current-user-group-policy.facade.js';
import {
  TenantInfrastructureFacade,
  TenantInfrastructureRegistration,
} from './application/tenant-infrastructure.js';
import { CurrentTenantInfrastructure } from './infrastructure/tenant-infrastructure-adapter.js';
import { TenantInfrastructureProofs } from './infrastructure/tenant-infrastructure-proof.js';
import { RevocationFacade } from './application/revocation.js';
import { CurrentRevocationFacade } from './infrastructure/revocation-adapter.js';
import {
  IntegrationScopeFacade,
  IntegrationScopeRegistration,
} from './application/integration-scope.js';
import { CurrentIntegrationScope } from './infrastructure/integration-scope.adapter.js';
import {
  SessionResourceAuthorityFacade,
  SessionResourceRegistration,
} from './application/session-resource-authority.js';
import { CurrentSessionResourceAuthority } from './infrastructure/current-session-resource-authority.js';
import { ProvisioningAccessFacade } from './application/provisioning-access.facade.js';
import {
  CurrentProvisioningAccess,
  ProvisioningAccessStateVerifier,
  ProvisioningAccessRegistration,
} from './infrastructure/provisioning-access.adapter.js';
import { PlatformPermissionFacade } from './application/platform-permission.js';
import { CurrentPlatformPermissionFacade } from './infrastructure/platform-permission.adapter.js';
import { AccessPolicyController } from './presentation/access-policy.controller.js';
import {
  CurrentAccessUseCase,
  CurrentAccessQuery,
  ResolveAccountsProjection,
} from './application/current-access.use-case.js';
import { AccessInitializationFacade } from './application/access-initialization.facade.js';
import { CurrentAccessInitializationFacade } from './application/current-access-initialization.facade.js';
import { InitialAccountAccessWriter } from './application/initial-account-access-writer.js';
import { InitialUserAccessWriter } from './application/initial-user-access-writer.js';
import { GrantsStateRepository, GroupGrantsRepository } from './application/groups-policy.js';
import { DrizzleGrantsStateRepository } from './infrastructure/persistence/drizzle-grants.repository.js';
import { DrizzleGroupGrantsRepository } from './infrastructure/persistence/drizzle-group-grants.repository.js';
import { ContactGroupGrantFacade } from './application/contact-group-grant.js';
import { CurrentContactGroupGrantFacade } from './infrastructure/contact-group-grant.adapter.js';
import { AccessReadFacade, CurrentReadAccessFactsPort } from './application/access-read-plan.js';
import { CurrentAccessReadFacade } from './infrastructure/access-read-plan.adapter.js';
import { DrizzleCurrentReadAccessFacts } from './infrastructure/current-read-access-facts.js';
import { Module } from '@nestjs/common';
import { DatabaseModule } from '#platform/database/database.module';
import { DeliverySessionOrigin } from './application/delivery-session-origin.js';
import { IdentityModule } from '#modules/identity';
import { WorkspacesModule } from '#modules/workspaces';
import { AccessFacade, CurrentAccessFactsPort } from './application/access-policy.js';
import { AccessContextResolver } from './application/access-context.js';
import { CurrentAccessFacade } from './infrastructure/access-policy-adapter.js';
import { DrizzleCurrentAccessFacts } from './infrastructure/groups-policy-adapter.js';

import { GroupsCatalogFacade } from './application/groups-catalog.facade.js';
import { CurrentGroupsCatalogFacade } from './application/current-groups-catalog.facade.js';
import { AccessRecordIds, GroupCatalogRepository } from './application/groups-policy.js';
import { DrizzleGroupCatalogRepository } from './infrastructure/persistence/drizzle-groups.repository.js';
import { CryptoAccessRecordIds } from './infrastructure/persistence/drizzle-grants.repository.js';

import { AccessPrivacyIntents } from './application/privacy-intents.facade.js';
import { PostgresAccessPrivacyIntents } from './infrastructure/privacy-intents.adapter.js';
@Module({
  imports: [IntegrationsModule, DatabaseModule, IdentityModule, WorkspacesModule],
  controllers: [AccessPolicyController],
  providers: [
    DeliverySessionOrigin,
    { provide: AccessPrivacyIntents, useClass: PostgresAccessPrivacyIntents },
    { provide: NativeInboundServiceFacade, useClass: CurrentNativeInboundService },
    AccessAuthentication,
    { provide: OriginalSessionSendFacade, useClass: CurrentOriginalSessionSend },
    CurrentOriginalSessionReconciliation,
    {
      provide: OriginalSessionReconciliationFacade,
      useExisting: CurrentOriginalSessionReconciliation,
    },
    {
      provide: OriginalSessionReconciliationRegistration,
      useExisting: CurrentOriginalSessionReconciliation,
    },
    SendEligibilityFactsReader,
    { provide: SendEligibilityFacade, useClass: CurrentSendEligibilityFacade },
    SendAccountFactsRegistry,
    { provide: SendAccountFactsRegistration, useExisting: SendAccountFactsRegistry },
    AccountGroupPolicyChanges,
    { provide: AccountGroupPolicyStateReader, useClass: DrizzleAccountGroupPolicyStateReader },
    { provide: AccountGroupPolicyFacade, useClass: CurrentAccountGroupPolicyFacade },
    TenantInfrastructureProofs,
    CurrentTenantInfrastructure,
    { provide: TenantInfrastructureFacade, useExisting: CurrentTenantInfrastructure },
    { provide: TenantInfrastructureRegistration, useExisting: CurrentTenantInfrastructure },
    IntegrationRevocationAuthority,
    { provide: SubscriptionAuthorityReader, useExisting: IntegrationRevocationAuthority },
    CurrentIntegrationRevocation,
    { provide: IntegrationRevocationFacade, useExisting: CurrentIntegrationRevocation },
    { provide: IntegrationRevocationRegistration, useExisting: CurrentIntegrationRevocation },
    CurrentRevocationFacade,
    { provide: RevocationFacade, useExisting: CurrentRevocationFacade },
    CurrentHistoryReadAuthority,
    { provide: HistoryReadAuthorityFacade, useExisting: CurrentHistoryReadAuthority },
    { provide: HistoryReadResourceRegistration, useExisting: CurrentHistoryReadAuthority },
    CurrentIntegrationScope,
    { provide: IntegrationScopeFacade, useExisting: CurrentIntegrationScope },
    { provide: IntegrationScopeRegistration, useExisting: CurrentIntegrationScope },
    CurrentSessionResourceAuthority,
    { provide: SessionResourceAuthorityFacade, useExisting: CurrentSessionResourceAuthority },
    { provide: SessionResourceRegistration, useExisting: CurrentSessionResourceAuthority },
    CurrentProvisioningAccess,
    ProvisioningAccessStateVerifier,
    ProvisioningAccessRegistration,
    { provide: ProvisioningAccessFacade, useExisting: CurrentProvisioningAccess },
    CurrentPlatformPermissionFacade,
    { provide: PlatformPermissionFacade, useExisting: CurrentPlatformPermissionFacade },
    CurrentAccessUseCase,
    CurrentAccessQuery,
    ResolveAccountsProjection,
    AccessContextResolver,
    InitialUserAccessWriter,
    InitialAccountAccessWriter,
    { provide: GrantsStateRepository, useClass: DrizzleGrantsStateRepository },
    { provide: GroupGrantsRepository, useClass: DrizzleGroupGrantsRepository },
    { provide: AccessInitializationFacade, useClass: CurrentAccessInitializationFacade },
    { provide: ContactGroupGrantFacade, useClass: CurrentContactGroupGrantFacade },
    { provide: CurrentReadAccessFactsPort, useClass: DrizzleCurrentReadAccessFacts },
    { provide: AccessReadFacade, useClass: CurrentAccessReadFacade },
    { provide: AccessRecordIds, useClass: CryptoAccessRecordIds },
    { provide: GroupCatalogRepository, useClass: DrizzleGroupCatalogRepository },
    { provide: GroupsCatalogFacade, useClass: CurrentGroupsCatalogFacade },
    { provide: UserGroupPolicyFacade, useClass: CurrentUserGroupPolicyFacade },
    { provide: CurrentAccessFactsPort, useClass: DrizzleCurrentAccessFacts },
    CurrentAccessFacade,
    { provide: AccessFacade, useExisting: CurrentAccessFacade },
  ],
  exports: [
    ResolveAccountsProjection,
    DeliverySessionOrigin,
    SubscriptionAuthorityReader,
    AccessPrivacyIntents,
    NativeInboundServiceFacade,
    OriginalSessionSendFacade,
    OriginalSessionReconciliationFacade,
    OriginalSessionReconciliationRegistration,
    HistoryReadAuthorityFacade,
    HistoryReadResourceRegistration,
    SendEligibilityFacade,
    SendAccountFactsRegistration,
    AccountGroupPolicyFacade,
    TenantInfrastructureFacade,
    TenantInfrastructureRegistration,
    RevocationFacade,
    IntegrationRevocationFacade,
    IntegrationRevocationRegistration,
    IntegrationScopeFacade,
    IntegrationScopeRegistration,
    SessionResourceAuthorityFacade,
    SessionResourceRegistration,
    ProvisioningAccessFacade,
    PlatformPermissionFacade,
    AccessInitializationFacade,
    AccessFacade,
    GroupsCatalogFacade,
    UserGroupPolicyFacade,
    AccessReadFacade,
    ContactGroupGrantFacade,
  ],
})
export class AccessModule {}

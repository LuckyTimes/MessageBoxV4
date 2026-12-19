export { AccessModule } from './access.module.js';
export {
  ResolveAccountsProjection,
  type ReadCurrentAccess,
} from './application/current-access.use-case.js';
export {
  AccessFacade,
  type AccessContextRequest,
  type CurrentAccessProjection,
  type AccessAdministrationRequest,
  type AccessAdministrationOperation,
  type CheckedAdministrationFacts,
  type CheckedAdministrationTarget,
} from './application/access-policy.js';

export {
  GroupsCatalogFacade,
  type CatalogGroup,
  type CreateCatalogGroup,
  type RenameCatalogGroup,
  type DeleteCatalogGroup,
  type CatalogGroupChange,
} from './application/groups-catalog.facade.js';

export { AccessReadFacade, type CheckedAccessReadPlan } from './application/access-read-plan.js';

export {
  ContactGroupGrantFacade,
  type ContactGroupRequest,
  type CheckedContactGroupGrant,
} from './application/contact-group-grant.js';

export {
  AccessInitializationFacade,
  type InitializeMemberAccess,
  type InitializedMemberAccess,
  type InitialMemberSendPolicy,
} from './application/access-initialization.facade.js';

export {
  PlatformPermissionFacade,
  type PlatformPermissionRequest,
  type CheckedPlatformPermission,
} from './application/platform-permission.js';

export { ProvisioningAccessFacade } from './application/provisioning-access.facade.js';

export {
  SessionResourceAuthorityFacade,
  SessionResourceRegistration,
  type SessionResourceFacts,
  type SessionResourceIssuer,
  type SessionResourceProducer,
  type SessionResourceRequest,
  type CheckedSessionResourcePermission,
  type CheckedSessionReplayPermission,
  type MarkReadResourceRequest,
} from './application/session-resource-authority.js';

export {
  IntegrationScopeFacade,
  IntegrationScopeRegistration,
  type IntegrationScopeRequest,
  type IntegrationScopeState,
  type IntegrationPurpose,
  type IntegrationOperation,
  type IntegrationScopeProducer,
  type IntegrationScopeIssuer,
  type IntegrationAssociationProducer,
  type IntegrationAssociationIssuer,
  type IntegrationAssociationState,
  type IntegrationAuthorityProofs,
  type CheckedIntegrationScope,
} from './application/integration-scope.js';

export {
  RevocationFacade,
  IntegrationRevocationFacade,
  IntegrationRevocationRegistration,
  type IntegrationRevocationProducer,
  type IntegrationRevocationState,
  type CheckedIntegrationRevocationAuthority,
  type CheckedRevocationAuthority,
  type RevocationUse,
} from './application/revocation.js';

export {
  TenantInfrastructureFacade,
  TenantInfrastructureRegistration,
  type InfrastructureProducer,
  type InfrastructureIssuer,
  type InfrastructureFacts,
  type InfrastructureIdentity,
  type InfrastructureRequest,
  type InfrastructureUse,
  type InfrastructureKind,
  type InfrastructureProvider,
} from './application/tenant-infrastructure.js';

export {
  UserGroupPolicyFacade,
  type UserGroupPolicyRequest,
  type UserGroupPolicySnapshot,
  type UserGroupPolicyCommand,
  type UserGroupPolicyVersions,
  type UserGroupPolicyChange,
  type UserGroupPolicyChangeResult,
  type UserPolicyOwnerFacts,
  UserGroupPolicyVersionConflictError,
} from './application/user-group-policy.facade.js';

export {
  AccountGroupPolicyFacade,
  type AccountGroupPolicyRequest,
  type AccountGroupPolicySnapshot,
  type AccountGroupPolicyCommand,
  type AccountGroupOwnerFacts,
  type AccountGroupPolicyChange,
  type PrunedAccountSelection,
  type AccountGroupPolicyChangeResult,
} from './application/account-group-policy.facade.js';

export {
  SendEligibilityFacade,
  SendAccountFactsRegistration,
} from './application/send-eligibility.facade.js';
export type {
  CurrentSendAccountFlags,
  SendAccountFactsRequest,
  SendAccountFactsProducer,
  SendEligibilitySnapshot,
  ReplyPolicyRequest,
  ReplyPolicyDecision,
} from './application/send-eligibility.facade.js';

export {
  HistoryReadAuthorityFacade,
  HistoryReadResourceRegistration,
} from './application/history-read-authority.js';
export type {
  HistoryReadResourceFacts,
  HistoryReadResourceIssuer,
  HistoryReadResourceProducer,
  CheckedHistoryReadPermission,
} from './application/history-read-authority.js';

export {
  OriginalSessionSendFacade,
  type OriginalSessionSendRequest,
  type CheckedOriginalSessionSend,
} from './application/original-session-send.facade.js';

export {
  OriginalSessionReconciliationFacade,
  OriginalSessionReconciliationRegistration,
  type OriginalSessionReconciliationIssuer,
} from './application/original-session-reconciliation.facade.js';

export {
  NativeInboundServiceFacade,
  type NativeInboundServiceOperation,
  type NativeInboundServiceRequest,
  type CheckedNativeInboundServicePermission,
} from './application/native-inbound-service.facade.js';

export { AccessPrivacyIntents } from './application/privacy-intents.facade.js';
export { SubscriptionAuthorityReader } from './application/revocation.js';

export {
  DeliverySessionOrigin,
  type DeliverySessionReference,
} from './application/delivery-session-origin.js';
export { permitsExistingBinding } from './infrastructure/binding-resource-policy.js';

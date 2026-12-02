export { IdentityModule } from './identity.module.js';
export {
  IdentityFacade,
  type IdentityUpdate,
  type IdentitySessionRevocation,
} from './application/memberships.js';
export {
  IdentityChangeIntentsFacade,
  type IdentityChangeIntent,
  type IdentityIntentConsumer,
} from './application/change-intents.facade.js';
export type { MembershipState, MembershipRole } from './domain/memberships.js';
export { LocalAuthenticationFacade } from './application/local-auth.js';

export {
  IdentityMembershipCreationFacade,
  type MembershipCreationInput,
  type CreatedMembership,
} from './application/membership-creation.js';

export {
  LocalCookieAuthenticationFacade,
  type LocalMutationHeaders,
  type LocalCookieHeaders,
} from './application/local-auth.js';

export { PlatformAuthorityFacade } from './application/platform-authority.js';
export type { PlatformPrincipalState } from './domain/platform-principals.js';
export {
  PlatformAuthenticationFacade,
  type PlatformReadHeaders,
  type PlatformAuthHeaders,
} from './application/platform-auth.js';
export { InitialOwnerFacade } from './application/initial-owner.js';

export {
  MembershipDirectoryFacade,
  type MembershipDirectoryQuery,
  type MembershipDirectoryEntry,
  type MembershipDirectoryPage,
} from './application/membership-directory.facade.js';

export {
  MembershipSelfChangeFacade,
  type MembershipSelfChangeTerminalContext,
} from './application/membership-self-change.facade.js';

export { LocalMembershipTerminalSessionFacade } from './application/local-membership-terminal-session.facade.js';

export {
  LocalMutationSessionFacade,
  LocalReadMutationSessionFacade,
  type LocalReadMutationPreparation,
} from './application/local-mutation-session.facade.js';

export { LocalOriginalSessionFacade } from './application/local-original-session.facade.js';
export type { LocalOriginalSessionReference } from './domain/local-auth.js';

import {
  LocalOriginalSessionFacade,
  CurrentLocalOriginalSession,
} from './application/local-original-session.facade.js';
import { LocalOriginalSessionReader } from './application/local-auth.js';
import {
  LocalMutationSessionFacade,
  LocalReadMutationSessionFacade,
} from './application/local-mutation-session.facade.js';
import { CurrentLocalMutationSession } from './infrastructure/local-mutation-session.adapter.js';
import { LocalMembershipTerminalSessionFacade } from './application/local-membership-terminal-session.facade.js';
import { CurrentLocalMembershipTerminalSession } from './infrastructure/local-membership-terminal-session.adapter.js';
import { LocalMembershipTerminalEvidence } from './infrastructure/local-membership-terminal-evidence.js';
import { MembershipSelfChangeFacade } from './application/membership-self-change.facade.js';
import { CurrentMembershipSelfChange } from './application/current-membership-self-change.facade.js';
import { MembershipDirectoryFacade } from './application/membership-directory.facade.js';
import { DrizzleMembershipDirectory } from './infrastructure/persistence/membership-directory.adapter.js';
import { PlatformAuthController } from './presentation/platform-auth.controller.js';
import { PlatformBrowserAuthentication } from './application/platform-auth.facade.js';
import {
  PlatformBootstrap,
  PlatformPasswordLogin,
  PlatformPasswordLogout,
} from './application/platform-auth.js';
import { PersistentPlatformBootstrap } from './infrastructure/platform-auth-bootstrap.adapter.js';
import {
  PlatformAuthActivationWorkflow,
  PersistentPlatformPasswordLogin,
  PlatformSessionWriteStatements,
} from './infrastructure/platform-auth-activation.adapter.js';
import {
  PlatformAuthTerminationWorkflow,
  PersistentPlatformPasswordLogout,
} from './infrastructure/platform-auth-termination.adapter.js';
import { ConfigModule } from '#platform/config/config.module';
import { LocalAuthController } from './presentation/local-auth.controller.js';
import { LocalSessionRestore } from './application/local-auth.js';
import { LocalBrowserAuthentication } from './application/local-auth.facade.js';
import { LocalPasswordLogout } from './application/local-password-logout.js';
import {
  LocalAuthTerminationWorkflow,
  PersistentLocalPasswordLogout,
} from './infrastructure/local-auth-termination.adapter.js';
import { PlatformAuthorityFacade } from './application/platform-authority.js';
import {
  DrizzlePlatformAuthority,
  PlatformCredentialRegistration,
} from './infrastructure/persistence/drizzle-platform-authority.repository.js';
import {
  PlatformAuthenticationFacade,
  PlatformSessionReader,
} from './application/platform-auth.js';
import { CurrentPlatformAuthentication } from './application/platform-auth.facade.js';
import {
  PlatformSessionStatements,
  PersistentPlatformSessionReader,
} from './infrastructure/platform-auth-adapter.js';
import {
  InitialOwnerFacade,
  InitialOwnerRepository,
  CurrentInitialOwner,
} from './application/initial-owner.js';
import { DrizzleInitialOwnerRepository } from './infrastructure/persistence/initial-owner.repository.js';
import { InitialOwnerRegistration } from './infrastructure/initial-owner.registration.js';
import { LocalAuthBootstrap } from './application/local-auth-bootstrap.js';
import { LocalPasswordLogin, LocalPasswordActivation } from './application/local-password-login.js';
import { LocalLoginAttemptLimiter } from './application/local-login-attempt.port.js';
import {
  LocalSessionCsrfChecker,
  LocalCookieAuthenticationFacade,
} from './application/local-auth.js';
import { CurrentLocalCookieAuthentication } from './presentation/local-auth.transport.js';
import { PersistentLocalAuthBootstrap } from './infrastructure/local-auth-bootstrap-credential.js';
import { PersistentLocalLoginAttemptLimiter } from './infrastructure/local-login-attempt.adapter.js';
import {
  LocalAuthActivationWorkflow,
  PersistentLocalPasswordActivation,
} from './infrastructure/local-auth-activation.adapter.js';
import {
  CurrentMembershipCreation,
  IdentityMembershipCreationFacade,
  MembershipCreationWriter,
} from './application/membership-creation.js';
import { DrizzleMembershipCreationWriter } from './infrastructure/persistence/membership-creation.writer.js';
import { WorkspacesModule } from '#modules/workspaces';
import { LocalAuthenticationFacade, LocalSessionReader } from './application/local-auth.js';
import { CurrentLocalAuthentication } from './application/local-auth.facade.js';
import { LocalAuthAdmissionRegistration } from './infrastructure/local-auth-admission.registration.js';
import { DrizzleLocalAuthRepository } from './infrastructure/persistence/drizzle-local-auth.repository.js';
import { Module } from '@nestjs/common';
import { DatabaseModule } from '#platform/database/database.module';
import {
  CurrentIdentityFacade,
  CredentialCandidateLookup,
  IdentityFacade,
  MembershipRepositoryFactory,
} from './application/memberships.js';
import { PasswordCodec } from './application/password-codec.js';
import { IdentityChangeIntentsFacade } from './application/change-intents.facade.js';
import { PasswordCodecAdapter } from './infrastructure/password-codec.adapter.js';
import {
  DrizzleMembershipRepositoryFactory,
  DrizzleIdentityChangeIntents,
} from './infrastructure/persistence/drizzle-memberships.repository.js';
import { PrivateCredentialCandidateLookup } from './infrastructure/persistence/credential-lookup.js';
@Module({
  imports: [ConfigModule, DatabaseModule, WorkspacesModule],
  controllers: [LocalAuthController, PlatformAuthController],
  providers: [
    { provide: LocalMutationSessionFacade, useClass: CurrentLocalMutationSession },
    { provide: LocalReadMutationSessionFacade, useExisting: LocalMutationSessionFacade },
    LocalMembershipTerminalEvidence,
    {
      provide: LocalMembershipTerminalSessionFacade,
      useClass: CurrentLocalMembershipTerminalSession,
    },
    { provide: MembershipDirectoryFacade, useClass: DrizzleMembershipDirectory },
    PlatformBrowserAuthentication,
    { provide: PlatformBootstrap, useClass: PersistentPlatformBootstrap },
    PlatformAuthActivationWorkflow,
    PlatformAuthTerminationWorkflow,
    { provide: PlatformPasswordLogin, useClass: PersistentPlatformPasswordLogin },
    { provide: PlatformPasswordLogout, useClass: PersistentPlatformPasswordLogout },
    PlatformSessionWriteStatements,
    LocalSessionRestore,
    LocalBrowserAuthentication,
    LocalAuthTerminationWorkflow,
    { provide: LocalPasswordLogout, useClass: PersistentLocalPasswordLogout },
    DrizzlePlatformAuthority,
    PlatformCredentialRegistration,
    { provide: PlatformAuthorityFacade, useExisting: DrizzlePlatformAuthority },
    { provide: PlatformSessionReader, useClass: PersistentPlatformSessionReader },
    PlatformSessionStatements,
    CurrentPlatformAuthentication,
    { provide: PlatformAuthenticationFacade, useExisting: CurrentPlatformAuthentication },
    CurrentInitialOwner,
    { provide: InitialOwnerFacade, useExisting: CurrentInitialOwner },
    { provide: InitialOwnerRepository, useClass: DrizzleInitialOwnerRepository },
    InitialOwnerRegistration,
    { provide: MembershipCreationWriter, useClass: DrizzleMembershipCreationWriter },
    { provide: IdentityMembershipCreationFacade, useClass: CurrentMembershipCreation },
    { provide: LocalOriginalSessionReader, useExisting: DrizzleLocalAuthRepository },
    { provide: LocalOriginalSessionFacade, useClass: CurrentLocalOriginalSession },
    DrizzleLocalAuthRepository,
    { provide: LocalSessionCsrfChecker, useExisting: DrizzleLocalAuthRepository },
    { provide: LocalSessionReader, useExisting: DrizzleLocalAuthRepository },
    { provide: LocalCookieAuthenticationFacade, useClass: CurrentLocalCookieAuthentication },
    { provide: LocalAuthBootstrap, useClass: PersistentLocalAuthBootstrap },
    { provide: LocalLoginAttemptLimiter, useClass: PersistentLocalLoginAttemptLimiter },
    LocalAuthActivationWorkflow,
    { provide: LocalPasswordActivation, useClass: PersistentLocalPasswordActivation },
    LocalPasswordLogin,
    CurrentLocalAuthentication,
    { provide: LocalAuthenticationFacade, useExisting: CurrentLocalAuthentication },
    LocalAuthAdmissionRegistration,
    { provide: CredentialCandidateLookup, useClass: PrivateCredentialCandidateLookup },
    { provide: PasswordCodec, useClass: PasswordCodecAdapter },
    { provide: MembershipRepositoryFactory, useClass: DrizzleMembershipRepositoryFactory },
    CurrentIdentityFacade,
    { provide: IdentityFacade, useExisting: CurrentIdentityFacade },
    { provide: MembershipSelfChangeFacade, useClass: CurrentMembershipSelfChange },
    { provide: IdentityChangeIntentsFacade, useClass: DrizzleIdentityChangeIntents },
  ],
  exports: [
    LocalOriginalSessionFacade,
    LocalMutationSessionFacade,
    LocalReadMutationSessionFacade,
    LocalMembershipTerminalSessionFacade,
    MembershipDirectoryFacade,
    MembershipSelfChangeFacade,
    PlatformAuthorityFacade,
    PlatformAuthenticationFacade,
    InitialOwnerFacade,
    LocalCookieAuthenticationFacade,
    IdentityMembershipCreationFacade,
    IdentityFacade,
    IdentityChangeIntentsFacade,
    LocalAuthenticationFacade,
  ],
})
export class IdentityModule {}

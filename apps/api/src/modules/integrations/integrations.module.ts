import {
  DialogAccessAuthority,
  DialogAccessRegistration,
  DialogEmbedFacade,
  DialogSdkConfirmationFacade,
  DialogRepository,
  DialogAssertionVerifier,
} from './application/dialog-embed-api.port.js';
import { CurrentDialogEmbed, DialogRuntime } from './application/dialog-embed-api.js';
import { DrizzleDialogEmbed } from './infrastructure/dialog-embed-api-adapter.js';
import { RsaDialogAssertionVerifier } from './infrastructure/dialog-assertion-verifier.js';
import { CurrentCabinetSso } from './application/cabinet-sso.js';
import { CabinetRuntime } from './application/cabinet-local-authority.js';
import {
  CabinetSsoFacade,
  CabinetSsoRepository,
  CabinetAssertionVerifier,
  CabinetLocalRegistration,
} from './application/cabinet-sso.port.js';
import { CabinetBootstrapReader } from './infrastructure/cabinet-bootstrap-reader.js';
import { DrizzleCabinetSso } from './infrastructure/cabinet-sso-adapter.js';
import { RsaCabinetAssertionVerifier } from './infrastructure/cabinet-assertion-verifier.js';
import { CurrentIntegrationAdmin } from './application/integration-admin.js';
import { IntegrationChangesFacade } from './application/integration-admin.port.js';
import { IntegrationDeliveryOrigin } from './application/integration-delivery-origin.js';
import { Module } from '@nestjs/common';
import { AuditModule } from '#modules/audit';
import { DatabaseModule } from '#platform/database/database.module';
import {
  IntegrationAdminFacade,
  IntegrationAdminRepository,
  IntegrationAuthority,
  IntegrationAuthorityRegistration,
} from './application/integration-admin.port.js';
import { DrizzleIntegrationAdmin } from './infrastructure/integration-admin-adapter.js';
@Module({
  imports: [DatabaseModule, AuditModule],
  providers: [
    DialogRuntime,
    DialogAccessAuthority,
    { provide: DialogAccessRegistration, useExisting: DialogAccessAuthority },
    CurrentDialogEmbed,
    { provide: DialogEmbedFacade, useExisting: CurrentDialogEmbed },
    { provide: DialogSdkConfirmationFacade, useExisting: DialogEmbedFacade },
    { provide: DialogRepository, useClass: DrizzleDialogEmbed },
    { provide: DialogAssertionVerifier, useClass: RsaDialogAssertionVerifier },
    CabinetRuntime,
    CabinetBootstrapReader,
    { provide: CabinetLocalRegistration, useExisting: CabinetRuntime },
    CurrentCabinetSso,
    { provide: CabinetSsoFacade, useExisting: CurrentCabinetSso },
    IntegrationDeliveryOrigin,
    { provide: CabinetSsoRepository, useClass: DrizzleCabinetSso },
    { provide: CabinetAssertionVerifier, useClass: RsaCabinetAssertionVerifier },
    IntegrationAuthority,
    { provide: IntegrationAuthorityRegistration, useExisting: IntegrationAuthority },
    DrizzleIntegrationAdmin,
    { provide: IntegrationAdminRepository, useExisting: DrizzleIntegrationAdmin },
    { provide: IntegrationChangesFacade, useExisting: DrizzleIntegrationAdmin },
    { provide: IntegrationAdminFacade, useClass: CurrentIntegrationAdmin },
  ],
  exports: [
    IntegrationDeliveryOrigin,
    DialogAccessRegistration,
    DialogEmbedFacade,
    DialogSdkConfirmationFacade,
    CabinetSsoFacade,
    CabinetLocalRegistration,
    IntegrationAdminFacade,
    IntegrationAuthorityRegistration,
    IntegrationChangesFacade,
  ],
})
export class IntegrationsModule {}

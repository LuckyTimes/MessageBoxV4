import { APP_GUARD } from '@nestjs/core';
import { DialogCredentialBoundary } from './presentation/dialog-credential-boundary.js';
import {
  DialogAttachmentAdmission,
  DialogAttachmentDelivery,
} from './application/dialog-attachment-delivery.js';
import { DialogAttachmentDeliveryController } from './presentation/dialog-attachment-delivery.controller.js';
import { DialogAttachmentMutation } from './application/dialog-attachment-mutation.js';
import { DialogAttachmentMutationController } from './presentation/dialog-attachment-mutation.controller.js';
import { DialogTransfer } from './application/dialog-transfer.js';
import { MediaEntrypointsModule } from '#modules/media-entrypoints';
import { DialogCommunityOpen } from './application/dialog-community-open.js';
import { DialogBinding } from './application/dialog-binding.js';
import { MessagingModule } from '#modules/messaging';
import { DialogOwners, DialogEmbedUseCase } from './application/dialog-embed-api.js';
import { DialogScopeProducer } from './application/dialog-scope.js';
import {
  DialogCommunityOpenController,
  DialogEmbedController,
} from './presentation/dialog-embed-api.controller.js';
import { Module } from '@nestjs/common';
import { DatabaseModule } from '#platform/database/database.module';
import { ConfigModule } from '#platform/config/config.module';
import { IntegrationsModule } from '#modules/integrations';
import { IdentityModule } from '#modules/identity';
import { WorkspacesModule } from '#modules/workspaces';
import { AccessModule } from '#modules/access';
import {
  CabinetAdmission,
  CabinetLocalAuthorityProducer,
} from './application/cabinet-authority.js';
import { CabinetRevocationProducer } from './application/cabinet-revocation.js';
import { CabinetSsoUseCase } from './application/cabinet-sso.use-case.js';
import { CabinetBrowserPolicy } from './application/cabinet-browser-policy.js';
import { CabinetSsoPrivacy } from './presentation/cabinet-sso-privacy.js';
import { CabinetSsoController } from './presentation/cabinet-sso.controller.js';
@Module({
  imports: [
    MessagingModule,
    MediaEntrypointsModule,
    DatabaseModule,
    ConfigModule,
    IntegrationsModule,
    IdentityModule,
    WorkspacesModule,
    AccessModule,
  ],
  controllers: [
    DialogEmbedController,
    DialogCommunityOpenController,
    DialogAttachmentDeliveryController,
    DialogAttachmentMutationController,
    CabinetSsoController,
  ],
  providers: [
    { provide: APP_GUARD, useClass: DialogCredentialBoundary },
    DialogAttachmentAdmission,
    DialogAttachmentDelivery,
    DialogAttachmentMutation,
    DialogTransfer,
    DialogBinding,
    DialogCommunityOpen,
    DialogOwners,
    DialogEmbedUseCase,
    DialogScopeProducer,
    CabinetAdmission,
    CabinetSsoPrivacy,
    CabinetLocalAuthorityProducer,
    CabinetRevocationProducer,
    CabinetSsoUseCase,
    CabinetBrowserPolicy,
  ],
})
export class IntegrationEntrypointsModule {}

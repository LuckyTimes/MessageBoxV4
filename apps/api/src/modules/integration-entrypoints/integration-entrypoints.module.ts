import { DialogCallMedia } from './application/dialog-call-media.js';
import {
  DialogRichContentAdmission,
  DialogRichContentScope,
} from './application/dialog-private-rich-content.js';
import { DialogPrivateRichContentController } from './presentation/dialog-private-rich-content.controller.js';
import { CallMediaDialogRegistration, CallsModule } from '#modules/calls';
import { IntegrationScopeFacade } from '#modules/access';
import { DialogEmbedFacade } from '#modules/integrations';
import { AppConfig } from '#platform/config/app-config';
import { TransactionRunner } from '#platform/database/transaction-runner';
import { APP_GUARD } from '@nestjs/core';
import { DialogCredentialBoundary } from './presentation/dialog-credential-boundary.js';
import {
  IframeAttachmentCredentials,
  IframeAttachmentAdmission,
  IframeAttachmentDelivery,
} from './application/dialog-attachment-delivery.js';
import {
  DialogAttachmentDeliveryController,
  IframeAttachmentHttp,
} from './presentation/dialog-attachment-delivery.controller.js';
import { DialogAttachmentMutation } from './application/dialog-attachment-mutation.js';
import { DialogAttachmentMutationController } from './presentation/dialog-attachment-mutation.controller.js';
import { DialogTransfer } from './application/dialog-transfer.js';
import {
  CabinetMediaDeliveryHttp,
  MediaDeliveryController,
  MediaEntrypointsModule,
} from '#modules/media-entrypoints';
import { DialogCommunityOpen } from './application/dialog-community-open.js';
import { VoiceRecordingController } from './presentation/voice-recording.controller.js';
import { DialogBindTargetsController } from './presentation/dialog-bind-targets.controller.js';
import { DialogBindTargetCursor } from './application/dialog-bind-target-cursor.js';
import { DialogBindTargetOwners, DialogBindTargets } from './application/dialog-bind-targets.js';
import { DialogBinding } from './application/dialog-binding.js';
import { MessagingModule } from '#modules/messaging';
import { DialogOwners, DialogEmbedUseCase } from './application/dialog-embed-api.js';
import { DialogScopeProducer } from './application/dialog-scope.js';
import {
  DialogCommunityOpenController,
  DialogEmbedController,
} from './presentation/dialog-embed-api.controller.js';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { Module, type CanActivate } from '@nestjs/common';
import { MessageBoxDialogRevision } from '@app/contracts';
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
// Calls owns these two POST handlers. All other credential routes stay with the dialog boundary.
function credentialBoundary(
  dialog: DialogCredentialBoundary,
  browser: CabinetBrowserPolicy,
): CanActivate {
  return {
    canActivate(context) {
      const http = context.switchToHttp();
      const request = http.getRequest<IncomingMessage>();
      if (
        request.method !== 'POST' ||
        (request.url !== '/api/v1/calls/control' && request.url !== '/api/v1/calls/control/query')
      )
        return dialog.canActivate(context);
      const response = http.getResponse<ServerResponse>();
      response.setHeader('Cache-Control', 'no-store');
      response.setHeader('Referrer-Policy', 'no-referrer');
      return admitsControlHeaders(request.headersDistinct, browser);
    },
  };
}

function admitsControlHeaders(
  headers: IncomingMessage['headersDistinct'],
  browser: CabinetBrowserPolicy,
) {
  const tokens = headers['authorization'];
  const revision = headers['x-messagebox-scope-revision'];
  if (!tokens) return revision === undefined;
  if (
    tokens.length !== 1 ||
    headers['cookie'] ||
    headers['x-csrf-token'] ||
    headers['origin']?.length !== 1
  )
    return false;
  browser.require(headers['origin'][0]);
  return admitsPurpose(tokens[0] ?? '', revision);
}

function admitsPurpose(token: string, revision: string[] | undefined) {
  if (token.startsWith('Bearer mbs1.')) return revision === undefined;
  return (
    token.startsWith('Bearer mbdb1.') &&
    revision?.length === 1 &&
    MessageBoxDialogRevision.safeParse(revision[0]).success
  );
}

@Module({
  imports: [
    MessagingModule,
    CallsModule,
    MediaEntrypointsModule,
    DatabaseModule,
    ConfigModule,
    IntegrationsModule,
    IdentityModule,
    WorkspacesModule,
    AccessModule,
  ],
  controllers: [
    DialogBindTargetsController,
    VoiceRecordingController,
    DialogEmbedController,
    DialogPrivateRichContentController,
    DialogCommunityOpenController,
    DialogAttachmentDeliveryController,
    DialogAttachmentMutationController,
    CabinetSsoController,
    MediaDeliveryController,
  ],
  providers: [
    DialogRichContentAdmission,
    DialogRichContentScope,
    DialogCredentialBoundary,
    {
      provide: APP_GUARD,
      useFactory: credentialBoundary,
      inject: [DialogCredentialBoundary, CabinetBrowserPolicy],
    },
    IframeAttachmentCredentials,
    IframeAttachmentAdmission,
    IframeAttachmentDelivery,
    IframeAttachmentHttp,
    { provide: CabinetMediaDeliveryHttp, useExisting: IframeAttachmentHttp },
    DialogAttachmentMutation,
    DialogTransfer,
    DialogBinding,
    DialogBindTargetCursor,
    DialogBindTargetOwners,
    DialogBindTargets,
    DialogCommunityOpen,
    DialogOwners,
    DialogEmbedUseCase,
    DialogScopeProducer,
    {
      provide: DialogCallMedia,
      useFactory: (
        ...[registration, dialog, runner, config, scopes]: [
          CallMediaDialogRegistration,
          DialogEmbedFacade,
          TransactionRunner,
          AppConfig,
          IntegrationScopeFacade,
        ]
      ) => new DialogCallMedia(registration, dialog, runner, { config, scopes }),
      inject: [
        CallMediaDialogRegistration,
        DialogEmbedFacade,
        TransactionRunner,
        AppConfig,
        IntegrationScopeFacade,
      ],
    },
    CabinetAdmission,
    CabinetSsoPrivacy,
    CabinetLocalAuthorityProducer,
    CabinetRevocationProducer,
    CabinetSsoUseCase,
    CabinetBrowserPolicy,
  ],
})
export class IntegrationEntrypointsModule {}

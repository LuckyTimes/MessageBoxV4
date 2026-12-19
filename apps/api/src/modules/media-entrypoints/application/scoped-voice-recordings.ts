import { Injectable } from '@nestjs/common';
import type { VoiceRecordingResponse } from '@app/contracts';
import { AccessFacade } from '#modules/access';
import { DialogEmbedFacade } from '#modules/integrations';
import { dialogVoiceCredentialBinding } from '#modules/messaging';
import { VoicePreparationConflictError, VoiceRecordingError } from '#modules/media';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { AttachmentAuthority, type AttachmentCommand } from './attachment-authority.js';
import { voiceRecordingResponse } from './voice-recording-response.js';
import { AttachmentAssociations } from './attachment-associations.js';
import {
  captureVoiceInput,
  DurablePrepareVoiceRecording,
  type VoiceAction,
  type VoiceAdmission,
  type VoiceDurableInput,
} from './voice-recording-durable.js';

/** The dialog entrypoint issues its existing media_upload proof in each fresh transaction. */
export interface ScopedVoiceSelection {
  readonly bearer: string;
  readonly scopeRevision: number;
  readonly issueUpload: (scope: TransactionScope, bearerProof: object) => Promise<object>;
}

@Injectable()
export class DialogVoiceUploadAuthority {
  constructor(
    private readonly access: AccessFacade,
    private readonly attachments: AttachmentAuthority,
    private readonly associations: AttachmentAssociations,
    private readonly dialog: DialogEmbedFacade,
  ) {}

  async open(selection: ScopedVoiceSelection, command: AttachmentCommand): Promise<VoiceAdmission> {
    const { bearer, scopeRevision, issueUpload } = selection;
    // Voice changes Media only. Its T10-exclusive stages can reuse the admitted
    // dialog read facts, and the runner reloads integration authority before commit.
    const proof = await this.dialog.bearer(bearer, 'read');
    const permissions = new WeakMap<TransactionScope, { permission: object; lineageId: string }>();
    return {
      tenantId: this.dialog.resolve(proof).tenantId,
      authBindingHash: dialogVoiceCredentialBinding(bearer, scopeRevision),
      proof: () => proof,
      authorizeDialog: async (scope: TransactionScope) => {
        const current = await this.dialog.current(scope, proof);
        if (
          !current.consumed ||
          current.revoked ||
          current.subjectId !== command.subjectId ||
          current.scopeRevision !== scopeRevision
        )
          throw new VoicePreparationConflictError();
        const context = await this.access.resolveCurrentContext(scope, {
          kind: 'dialog_iframe',
          proof,
        });
        const authorization = await this.attachments.authorizeContext(scope, context, command);
        const permission = await this.associations.authorize(
          scope,
          authorization,
          await issueUpload(scope, proof),
        );
        permissions.set(scope, { permission, lineageId: current.id });
        return authorization;
      },
      revalidate: async (scope: TransactionScope) => {
        const grant = permissions.get(scope);
        if (!grant) throw new VoiceRecordingError('unavailable');
        const checked = await this.associations.revalidate(scope, grant.permission);
        if (
          checked.integration.lineageId !== grant.lineageId ||
          checked.integration.scopeRevision !== scopeRevision
        )
          throw new VoicePreparationConflictError();
      },
    };
  }
}

@Injectable()
export class ScopedVoiceRecordings {
  constructor(
    private readonly authority: DialogVoiceUploadAuthority,
    private readonly preparations: DurablePrepareVoiceRecording,
  ) {}

  async execute(
    action: VoiceAction,
    selection: ScopedVoiceSelection,
    input: VoiceDurableInput,
  ): Promise<VoiceRecordingResponse> {
    const captured = captureVoiceInput(input);
    const admission = await this.authority.open(selection, captured.command);
    return voiceRecordingResponse(await this.preparations.runAdmitted(captured, admission, action));
  }
}

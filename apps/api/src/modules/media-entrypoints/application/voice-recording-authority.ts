import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { AccessReadFacade } from '#modules/access';
import { ConnectionFacade } from '#modules/connections';
import { TransferStateFacade } from '#modules/messaging';
import { VoiceRecordingError, type VoicePreparationContext } from '#modules/media';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { AttachmentAuthority, type AttachmentAuthorization } from './attachment-authority.js';
import { attachmentOwner } from './attachment-planning.js';
import type { VoiceDurableInput } from './voice-recording-durable.js';
import type { VoiceStageRequest } from './voice-recording-stages.js';

export type VoiceDialogAuthorization = (
  scope: TransactionScope,
) => Promise<AttachmentAuthorization>;

export function voiceAuthBinding(cookie: unknown): string {
  if (typeof cookie !== 'string') throw new VoiceRecordingError('unavailable');
  return createHash('sha256').update(cookie).digest('hex');
}
type AuthorizedVoicePreparation = Readonly<{
  context: VoicePreparationContext;
  authorization: AttachmentAuthorization;
}>;

@Injectable()
export class VoicePreparationAuthority {
  constructor(
    private readonly attachments: AttachmentAuthority,
    private readonly reads: AccessReadFacade,
    private readonly routes: TransferStateFacade,
    private readonly connections: ConnectionFacade,
  ) {}
  async discover(
    scope: TransactionScope,
    proof: unknown,
    input: VoiceDurableInput,
    authorizeDialog?: VoiceDialogAuthorization,
  ): Promise<readonly string[]> {
    const authorization = await this.attachment(scope, proof, input, authorizeDialog);
    return (await this.attachments.revalidate(scope, authorization)).permission.resource
      .conversationAccountIds;
  }
  async authorize(
    scope: TransactionScope,
    proof: unknown,
    request: VoiceStageRequest,
  ): Promise<AuthorizedVoicePreparation> {
    const input = request.input;
    const authorization = await this.attachment(scope, proof, input, request.authorizeDialog);
    const checked = await this.attachments.revalidate(scope, authorization);
    const accountIds = checked.permission.resource.conversationAccountIds;
    const state = await this.routes.executeInScope(scope, authorization.context, {
      subjectId: input.command.subjectId,
      accountIds,
    });
    if (
      !state.candidates.some(
        (route) =>
          route.accountId === input.accountId && route.conversationId === input.conversationId,
      )
    )
      throw new VoiceRecordingError('unavailable');
    const account = await this.connections.findCurrent(scope, input.accountId);
    if (!account || account.archived || !account.enabled)
      throw new VoiceRecordingError('unavailable');
    const facts = await this.reads.revalidate(scope, authorization.plan);
    // A scoped stage revalidates the same resource and read plan with its integration grant before commit.
    if (!request.authorizeDialog) await this.attachments.revalidate(scope, authorization);
    return {
      authorization,
      context: {
        ...attachmentOwner(checked),
        accountId: input.accountId,
        conversationId: input.conversationId,
        accountGeneration: account.accountGeneration,
        provider: account.provider,
        authBindingHash: request.authBindingHash,
        authorityStamp: createHash('sha256')
          .update(
            JSON.stringify([
              facts.lifecycleRevision,
              String(facts.membershipRevision),
              String(facts.credentialRevision),
              String(facts.authRevision),
              facts.accessRevision,
              facts.configVersion,
              checked.permission.resource.subjectVersion,
            ]),
          )
          .digest('hex'),
      },
    };
  }
  private attachment(
    scope: TransactionScope,
    proof: unknown,
    input: VoiceDurableInput,
    authorizeDialog?: VoiceDialogAuthorization,
  ) {
    return authorizeDialog
      ? authorizeDialog(scope)
      : this.attachments.authorize(scope, proof, input.command);
  }
}

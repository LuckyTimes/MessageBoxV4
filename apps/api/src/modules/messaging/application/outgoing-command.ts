import {
  OutgoingOperationCapabilities,
  type OutgoingOperationObservation,
} from './outgoing-operation-capabilities.js';
import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type {
  MessageBoxScopedOutboundPolicyQuery,
  MessageBoxScopedOutboundPolicyResponse,
} from '@app/contracts';
import { ReadScopedOutboundPolicy } from '#modules/connections';
import {
  PrivateDeliveryCredentials,
  type PrivateDeliveryMutationHeaders,
  type PrivateDeliveryHeaders,
} from './private-delivery-credentials.js';
import { OutgoingOriginTransaction } from './outgoing-origin-transaction.js';
import {
  captureOutgoingCommand,
  hasOutgoingText,
  type OutgoingCommand,
} from '../domain/outgoing-command.js';
import { OutgoingAttachmentPlanChangedError } from './outgoing-command-planning.js';
import { UnsupportedOutgoingPayloadError } from './outgoing-attachment-binding.js';
import { OutgoingCommandOperation } from './outgoing-command-operation.js';
import { planOutgoing } from './outgoing-command-planning.js';
import type { CurrentOutgoingOutcome } from './outgoing-command.repository.js';
import type { ChannelSelection, ConsentReference } from '../domain/dialog-transfer.js';

function requireDialogPayload(
  command: OutgoingCommand,
  observation: OutgoingOperationObservation | undefined,
): void {
  if (command.attachmentIds.length === 0) {
    if (!observation && hasOutgoingText(command.text)) return;
  } else if (command.attachmentIds.length === 1) {
    // The operation comes from the current upload and its owner, never from a browser hint.
    if (observation?.operation === 'message.document') return;
    if (observation?.operation === 'message.voice' && command.text === null) return;
  }
  throw new UnsupportedOutgoingPayloadError();
}

@Injectable()
export class OutgoingCommandUseCase {
  constructor(
    private readonly credentials: PrivateDeliveryCredentials,
    private readonly transactions: OutgoingOriginTransaction,
    private readonly operation: OutgoingCommandOperation,
    private readonly capabilities: OutgoingOperationCapabilities,
  ) {}
  async execute(
    headers: PrivateDeliveryMutationHeaders,
    input: OutgoingCommand,
  ): Promise<CurrentOutgoingOutcome> {
    const capturedHeaders = Object.freeze({ ...headers });
    const command = captureOutgoingCommand(input);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt(capturedHeaders, command);
      } catch (error: unknown) {
        if (!(error instanceof OutgoingAttachmentPlanChangedError) || attempt >= 2) throw error;
      }
    }
  }
  private async attempt(
    capturedHeaders: PrivateDeliveryMutationHeaders,
    command: OutgoingCommand,
  ): Promise<CurrentOutgoingOutcome> {
    return this.credentials.mutate(capturedHeaders, async (session) => {
      const { dialogVoiceBinding, proof } = session;
      if (dialogVoiceBinding && command.attachmentIds.length > 1)
        throw new UnsupportedOutgoingPayloadError();
      const cookieHash =
        typeof capturedHeaders.cookie === 'string'
          ? createHash('sha256').update(capturedHeaders.cookie).digest('hex')
          : null;
      const bindingHash = dialogVoiceBinding ?? session.cabinetVoiceBinding ?? cookieHash;
      const staged = planOutgoing(session.binding, command, bindingHash);
      const planned =
        command.attachmentIds.length === 0
          ? staged
          : Object.freeze({
              ...staged,
              attachmentPlan: await this.capabilities.discover(capturedHeaders, staged),
            });
      const operationObservation = await this.capabilities.observe(capturedHeaders, proof, planned);
      try {
        if (dialogVoiceBinding) requireDialogPayload(command, operationObservation);
        return await this.transactions.run(
          proof,
          { ...planned, operationObservation },
          async (scope, authenticated) => {
            if (dialogVoiceBinding || session.cabinetVoiceBinding) await session.revalidate(scope);
            const result = await this.operation.execute(scope, proof, authenticated);
            await session.revalidate(scope);
            return result;
          },
        );
      } finally {
        this.capabilities.finish(operationObservation);
      }
    });
  }
}

const outboundPolicyTimeoutMs = 5000;
export type OutgoingPolicyTarget = ChannelSelection &
  Partial<ConsentReference> &
  Readonly<{ expectedVersion: number }>;

export class OutboundPolicySelection {
  readonly headers: PrivateDeliveryHeaders;
  readonly target: OutgoingPolicyTarget;
  readonly validUntilMs = Date.now() + outboundPolicyTimeoutMs;

  constructor(headers: PrivateDeliveryHeaders, query: MessageBoxScopedOutboundPolicyQuery) {
    this.headers = Object.freeze({ ...headers });
    this.target = Object.freeze({
      subjectId: query.subject_id.toLowerCase(),
      accountId: query.account_id.toLowerCase(),
      conversationId: query.conversation_id.toLowerCase(),
      expectedSessionId: query.session_id.toLowerCase(),
      expectedVersion: query.expected_version,
      expectedAssignmentVersion: query.expected_assignment_version,
      expectedGeneration: query.dialog_generation,
      ...(query.consent_id === undefined
        ? {}
        : { consentId: query.consent_id.toLowerCase(), consentVersion: query.consent_version }),
    });
  }
}

@Injectable()
export class ReadOutgoingPolicyUseCase {
  constructor(private readonly policy: ReadScopedOutboundPolicy) {}

  execute(
    headers: PrivateDeliveryHeaders,
    query: MessageBoxScopedOutboundPolicyQuery,
    signal: AbortSignal,
  ): Promise<MessageBoxScopedOutboundPolicyResponse> {
    return this.policy.execute(
      new OutboundPolicySelection(headers, query),
      AbortSignal.any([signal, AbortSignal.timeout(outboundPolicyTimeoutMs)]),
    );
  }
}

import { OutgoingOperationCapabilities } from './outgoing-operation-capabilities.js';
import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type {
  MessageBoxScopedOutboundPolicyQuery,
  MessageBoxScopedOutboundPolicyResponse,
} from '@app/contracts';
import { ReadScopedOutboundPolicy } from '#modules/connections';
import {
  LocalMutationSessionFacade,
  type LocalCookieHeaders,
  type LocalMutationHeaders,
} from '#modules/identity';
import { OutgoingOriginTransaction } from './outgoing-origin-transaction.js';
import { captureOutgoingCommand, type OutgoingCommand } from '../domain/outgoing-command.js';
import { OutgoingAttachmentPlanChangedError } from './outgoing-command-planning.js';
import { OutgoingCommandOperation } from './outgoing-command-operation.js';
import { planOutgoing } from './outgoing-command-planning.js';
import type { CurrentOutgoingOutcome } from './outgoing-command.repository.js';
import type { ChannelSelection, ConsentReference } from '../domain/dialog-transfer.js';

@Injectable()
export class OutgoingCommandUseCase {
  constructor(
    private readonly mutations: LocalMutationSessionFacade,
    private readonly transactions: OutgoingOriginTransaction,
    private readonly operation: OutgoingCommandOperation,
    private readonly capabilities: OutgoingOperationCapabilities,
  ) {}
  async execute(
    headers: LocalMutationHeaders,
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
    capturedHeaders: LocalMutationHeaders,
    command: OutgoingCommand,
  ): Promise<CurrentOutgoingOutcome> {
    const intent = await this.mutations.prepare(capturedHeaders);
    try {
      const staged = planOutgoing(
        this.mutations.resolve(intent),
        command,
        typeof capturedHeaders.cookie === 'string'
          ? createHash('sha256').update(capturedHeaders.cookie).digest('hex')
          : null,
      );
      const planned =
        command.attachmentIds.length === 0
          ? staged
          : Object.freeze({
              ...staged,
              attachmentPlan: await this.capabilities.discover(capturedHeaders, staged),
            });
      const proof = this.mutations.proof(intent);
      const operationObservation = await this.capabilities.observe(capturedHeaders, proof, planned);
      try {
        return await this.transactions.run(
          proof,
          { ...planned, operationObservation },
          async (scope, authenticated) => {
            const result = await this.operation.execute(scope, proof, authenticated);
            await this.mutations.revalidate(scope, intent);
            return result;
          },
        );
      } finally {
        this.capabilities.finish(operationObservation);
      }
    } finally {
      this.mutations.finish(intent);
    }
  }
}

const outboundPolicyTimeoutMs = 5000;
export type OutgoingPolicyTarget = ChannelSelection &
  Partial<ConsentReference> &
  Readonly<{ expectedVersion: number }>;

export class OutboundPolicySelection {
  readonly headers: LocalCookieHeaders;
  readonly target: OutgoingPolicyTarget;
  readonly validUntilMs = Date.now() + outboundPolicyTimeoutMs;

  constructor(headers: LocalCookieHeaders, query: MessageBoxScopedOutboundPolicyQuery) {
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
    headers: LocalCookieHeaders,
    query: MessageBoxScopedOutboundPolicyQuery,
    signal: AbortSignal,
  ): Promise<MessageBoxScopedOutboundPolicyResponse> {
    return this.policy.execute(
      new OutboundPolicySelection(headers, query),
      AbortSignal.any([signal, AbortSignal.timeout(outboundPolicyTimeoutMs)]),
    );
  }
}

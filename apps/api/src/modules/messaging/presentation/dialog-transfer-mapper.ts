import type { IncomingMessage } from 'node:http';
import { BadRequestException } from '@nestjs/common';
import {
  MessageBoxTransferParams,
  MessageBoxTransferQuery,
  MessageBoxTransferRequest,
  MessageBoxChannelConsentRequest,
  MessageBoxTransferStateResponse,
  MessageBoxTransferResponse,
  MessageBoxChannelConsentResponse,
} from '@app/contracts';
import type { LocalMutationHeaders } from '#modules/identity';
import type {
  TransferCommand,
  ConsentCommand,
  TransferState,
  TransferResponse,
  ConsentResponse,
} from '../application/dialog-transfer.js';

export function transferTarget(params: unknown, query: unknown): string {
  const parsed = MessageBoxTransferParams.safeParse(params);
  if (!parsed.success || !MessageBoxTransferQuery.safeParse(query).success)
    throw new BadRequestException();
  return parsed.data.id;
}
export function assertTransferGetPayload(request: IncomingMessage): void {
  if (
    request.headers['transfer-encoding'] !== undefined ||
    (request.headers['content-length'] !== undefined && request.headers['content-length'] !== '0')
  )
    throw new BadRequestException();
}
export function transferHeaders(request: IncomingMessage): LocalMutationHeaders {
  return Object.freeze({
    cookie: request.headers.cookie,
    authorization: request.headers.authorization,
    origin: request.headers.origin,
    csrfToken: request.headers['x-csrf-token'],
  });
}
export function transferCommand(subjectId: string, body: unknown): TransferCommand {
  const parsed = MessageBoxTransferRequest.safeParse(body);
  if (!parsed.success) throw new BadRequestException();
  const data = parsed.data;
  return {
    subjectId,
    idempotencyKey: data.idempotency_key,
    expectedVersion: data.expected_version,
    expectedAssignmentVersion: data.expected_assignment_version,
    expectedGeneration: data.dialog_generation,
    targetGroupId: data.target_group_id,
  };
}
export function consentCommand(subjectId: string, body: unknown): ConsentCommand {
  const parsed = MessageBoxChannelConsentRequest.safeParse(body);
  if (!parsed.success) throw new BadRequestException();
  const data = parsed.data;
  return {
    subjectId,
    idempotencyKey: data.idempotency_key,
    expectedAssignmentVersion: data.expected_assignment_version,
    expectedGeneration: data.dialog_generation,
    expectedSessionId: data.session_id,
    conversationId: data.conversation_id,
    accountId: data.account_id,
  };
}
export function transferStateJson(state: TransferState): string {
  return JSON.stringify(
    MessageBoxTransferStateResponse.parse({
      current: state.current,
      requires_ack: state.requiresAck,
      targets: state.targets,
      candidates: state.candidates.map((route) => ({
        conversation_id: route.conversationId,
        account_id: route.accountId,
        is_original: route.isOriginal,
      })),
    }),
  );
}
export function transferResultJson(result: TransferResponse): string {
  if (result.status === 'access_revoked')
    return JSON.stringify(MessageBoxTransferResponse.parse(result));
  return JSON.stringify(
    MessageBoxTransferResponse.parse({
      status: result.status,
      outcome: { subject_id: result.outcome.subjectId, version: result.outcome.version },
      current: result.current,
    }),
  );
}
export function consentResultJson(result: ConsentResponse): string {
  return JSON.stringify(
    MessageBoxChannelConsentResponse.parse({
      consent_id: result.consentId,
      consent_version: result.consentVersion,
      assignment_version: result.assignmentVersion,
      account_id: result.accountId,
    }),
  );
}

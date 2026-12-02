import { isUtf8 } from 'node:buffer';
import type { IncomingMessage } from 'node:http';
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Param,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import {
  MessageBoxDeliveryOriginalKeyHeader,
  MessageBoxDeliveryOriginalOutcomeQuery,
  MessageBoxOutgoingCommandResponse,
  MessageBoxDeliveryParams,
  MessageBoxDeliveryQuery,
  MessageBoxDeliveryRetryRequest,
  MessageBoxDeliveryResponse,
  MessageBoxDeliveryRetryResponse,
} from '@app/contracts';
import {
  DeliveryStatusUseCase,
  DeliveryRetryUseCase,
  DeliveryOriginalOutcomeUseCase,
} from '../application/delivery-recovery.js';
import type { CurrentDelivery } from '../application/delivery-recovery.repository.js';
import type { DeliveryRetryCommand } from '../domain/delivery-recovery.js';
import { assertTransferGetPayload } from './dialog-transfer-mapper.js';

function originalClientKey(request: IncomingMessage): string {
  const headers = request.headersDistinct['x-messagebox-original-idempotency-key'];
  const parsed = MessageBoxDeliveryOriginalKeyHeader.safeParse(
    headers?.length === 1 ? headers[0] : undefined,
  );
  if (!parsed.success) throw new BadRequestException();
  const decoded = Buffer.from(parsed.data, 'base64url');
  if (
    decoded.length < 8 ||
    decoded.length > 128 ||
    decoded.toString('base64url') !== parsed.data ||
    !isUtf8(decoded) ||
    decoded.includes(0)
  )
    throw new BadRequestException();
  return decoded.toString('utf8');
}

function messageId(params: unknown, query: unknown): string {
  const parsed = MessageBoxDeliveryParams.safeParse(params);
  if (!parsed.success || !MessageBoxDeliveryQuery.safeParse(query).success)
    throw new BadRequestException();
  return parsed.data.messageId;
}
function retryCommand(id: string, body: unknown): DeliveryRetryCommand {
  const parsed = MessageBoxDeliveryRetryRequest.safeParse(body);
  if (!parsed.success) throw new BadRequestException();
  const data = parsed.data;
  return {
    messageId: id,
    subjectId: data.subject_id,
    accountId: data.account_id,
    conversationId: data.conversation_id,
    sessionId: data.session_id,
    expectedVersion: data.expected_version,
    expectedAssignmentVersion: data.expected_assignment_version,
    dialogGeneration: data.dialog_generation,
    expectedAttemptId: data.expected_attempt_id,
    idempotencyKey: data.idempotency_key,
    consent:
      data.consent_id === undefined || data.consent_version === undefined
        ? null
        : { id: data.consent_id, version: data.consent_version },
  };
}
function response(current: CurrentDelivery): MessageBoxDeliveryResponse {
  const projection = current.projection;
  const attempt = current.attempts.find((entry) => entry.id === current.origin.currentAttemptId);
  return MessageBoxDeliveryResponse.parse({
    message_id: current.origin.messageId,
    initial_attempt_id: current.initialAttemptId,
    current_attempt_id: current.origin.currentAttemptId,
    status: projection.status,
    current_attempt_status: projection.currentAttemptStatus,
    retryable: projection.retryable,
    retry_eligible: projection.retryable,
    retry_denial: projection.retryable ? null : 'not_retryable',
    delivery_note: attempt?.deliveryNote ?? null,
    conflict: projection.conflict,
  });
}
function cancellation(request: IncomingMessage) {
  const controller = new AbortController();
  const abort = () => {
    controller.abort();
  };
  if (request.socket.destroyed) abort();
  else request.socket.once('close', abort);
  return {
    signal: controller.signal,
    finish: () => request.socket.removeListener('close', abort),
  };
}
@Controller({ path: 'messages', version: '1' })
export class DeliveryRecoveryController {
  constructor(
    private readonly statuses: DeliveryStatusUseCase,
    private readonly retries: DeliveryRetryUseCase,
    private readonly originalOutcomes: DeliveryOriginalOutcomeUseCase,
  ) {}
  @Get('outgoing-outcome')
  @Header('Cache-Control', 'no-store')
  async readOriginalOutcome(
    @Req() request: IncomingMessage,
    @Query() query: unknown,
  ): Promise<MessageBoxOutgoingCommandResponse> {
    assertTransferGetPayload(request);
    const parsed = MessageBoxDeliveryOriginalOutcomeQuery.safeParse(query);
    if (!parsed.success) throw new BadRequestException();
    const data = parsed.data;
    const result = await this.originalOutcomes.execute(
      { cookie: request.headers.cookie, authorization: request.headers.authorization },
      {
        subjectId: data.subject_id,
        accountId: data.account_id,
        conversationId: data.conversation_id,
        sessionId: data.session_id,
        expectedVersion: data.expected_version,
        expectedAssignmentVersion: data.expected_assignment_version,
        dialogGeneration: data.dialog_generation,
        clientKey: originalClientKey(request),
      },
    );
    return MessageBoxOutgoingCommandResponse.parse({
      intent_id: result.intentId,
      message_id: result.messageId,
      initial_attempt_id: result.initialAttemptId,
      current_attempt_id: result.currentAttemptId,
      status: result.status,
    });
  }
  @Get(':messageId/delivery')
  @Header('Cache-Control', 'no-store')
  async read(
    @Req() request: IncomingMessage,
    @Param() params: unknown,
    @Query() query: unknown,
  ): Promise<MessageBoxDeliveryResponse> {
    if (
      request.headers['transfer-encoding'] !== undefined ||
      (request.headers['content-length'] !== undefined && request.headers['content-length'] !== '0')
    )
      throw new BadRequestException();
    const result = await this.statuses.execute(
      {
        cookie: request.headers.cookie,
        authorization: request.headers.authorization,
      },
      messageId(params, query),
    );
    return response(result);
  }
  @Post(':messageId/retry')
  @HttpCode(202)
  @Header('Cache-Control', 'no-store')
  async retry(
    @Req() request: IncomingMessage,
    @Param() params: unknown,
    @Query() query: unknown,
    @Body() body: unknown,
  ): Promise<MessageBoxDeliveryRetryResponse> {
    const pending = cancellation(request);
    try {
      const result = await this.retries.execute(
        {
          cookie: request.headers.cookie,
          authorization: request.headers.authorization,
          origin: request.headers.origin,
          csrfToken: request.headers['x-csrf-token'],
        },
        retryCommand(messageId(params, query), body),
        pending.signal,
      );
      return MessageBoxDeliveryRetryResponse.parse({
        ...response(result.current),
        intent_id: result.outcome.intentId,
        retry_attempt_id: result.outcome.retryAttemptId,
      });
    } finally {
      pending.finish();
    }
  }
}

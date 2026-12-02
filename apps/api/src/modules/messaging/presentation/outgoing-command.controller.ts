import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Inject,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import {
  MessageBoxOutgoingCommandRequest,
  MessageBoxOutgoingCommandQuery,
  MessageBoxOutgoingCommandResponse,
  MessageBoxScopedOutboundPolicyQuery,
  MessageBoxScopedOutboundPolicyResponse,
} from '@app/contracts';
import type { OutgoingCommand } from '../domain/outgoing-command.js';
import {
  OutgoingCommandUseCase,
  ReadOutgoingPolicyUseCase,
} from '../application/outgoing-command.js';
import { assertTransferGetPayload } from './dialog-transfer-mapper.js';

function command(body: unknown, query: unknown): OutgoingCommand {
  const parsed = MessageBoxOutgoingCommandRequest.safeParse(body);
  if (!parsed.success || !MessageBoxOutgoingCommandQuery.safeParse(query).success)
    throw new BadRequestException();
  const data = parsed.data;
  return {
    subjectId: data.subject_id,
    accountId: data.account_id,
    conversationId: data.conversation_id,
    sessionId: data.session_id,
    expectedVersion: data.expected_version,
    expectedAssignmentVersion: data.expected_assignment_version,
    dialogGeneration: data.dialog_generation,
    idempotencyKey: data.idempotency_key,
    text: data.text,
    attachmentIds: data.attachment_ids,
    consent:
      data.consent_id === undefined || data.consent_version === undefined
        ? null
        : { id: data.consent_id, version: data.consent_version },
  };
}
@Controller({ path: 'messages', version: '1' })
export class OutgoingCommandController {
  constructor(
    @Inject(OutgoingCommandUseCase) private readonly commands: OutgoingCommandUseCase,
    @Inject(ReadOutgoingPolicyUseCase) private readonly policy: ReadOutgoingPolicyUseCase,
  ) {}

  @Get('outbound-policy')
  @Header('Cache-Control', 'no-store')
  async outboundPolicy(
    @Req() request: IncomingMessage,
    @Res({ passthrough: true }) response: ServerResponse,
    @Query() query: unknown,
  ): Promise<MessageBoxScopedOutboundPolicyResponse> {
    assertTransferGetPayload(request);
    const parsed = MessageBoxScopedOutboundPolicyQuery.safeParse(query);
    if (!parsed.success) throw new BadRequestException();

    const controller = new AbortController();
    const abort = (): void => {
      controller.abort();
    };
    const close = (): void => {
      if (!response.writableEnded) abort();
    };
    request.once('aborted', abort);
    response.once('close', close);
    if ((request.destroyed && !request.complete) || response.destroyed) abort();
    try {
      const result = await this.policy.execute(
        { cookie: request.headers.cookie, authorization: request.headers.authorization },
        parsed.data,
        controller.signal,
      );
      return MessageBoxScopedOutboundPolicyResponse.parse(result);
    } finally {
      request.removeListener('aborted', abort);
      response.removeListener('close', close);
    }
  }

  @Post()
  @HttpCode(202)
  @Header('Content-Type', 'application/json')
  @Header('Cache-Control', 'no-store')
  async post(
    @Req() request: IncomingMessage,
    @Query() query: unknown,
    @Body() body: unknown,
  ): Promise<MessageBoxOutgoingCommandResponse> {
    const input = command(body, query);
    const result = await this.commands.execute(
      {
        cookie: request.headers.cookie,
        authorization: request.headers.authorization,
        origin: request.headers.origin,
        csrfToken: request.headers['x-csrf-token'],
      },
      input,
    );
    return MessageBoxOutgoingCommandResponse.parse({
      intent_id: result.intentId,
      message_id: result.messageId,
      initial_attempt_id: result.initialAttemptId,
      current_attempt_id: result.currentAttemptId,
      status: result.status,
    });
  }
}

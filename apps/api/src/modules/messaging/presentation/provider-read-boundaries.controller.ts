import type { IncomingMessage } from 'node:http';
import {
  Body,
  Controller,
  Header,
  HttpCode,
  InternalServerErrorException,
  Param,
  Post,
  Req,
} from '@nestjs/common';
import {
  MessageBoxProviderBoundaryRequest,
  MessageBoxProviderBoundaryResponse,
  MessageBoxUuid,
} from '@app/contracts';
import { readHttpCorrelation } from '#platform/http/errors';
import { InvalidReadRequestError } from '../domain/message-reads.js';
import { PublishProviderBoundary } from '../application/provider-read-boundaries.js';

@Controller({ path: 'subjects', version: '1' })
export class ProviderReadBoundariesController {
  constructor(private readonly publisher: PublishProviderBoundary) {}
  @Post(':id/conversations/:conversationId/provider-read-boundary')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async publish(
    @Req() request: IncomingMessage,
    @Param() params: unknown,
    @Body() body: unknown,
  ): Promise<MessageBoxProviderBoundaryResponse> {
    const route = this.route(params);
    const parsed = MessageBoxProviderBoundaryRequest.safeParse(body);
    if (!parsed.success) throw new InvalidReadRequestError();
    const correlationId = readHttpCorrelation(request);
    if (!correlationId) throw new InternalServerErrorException();
    const command = parsed.data;
    const result = await this.publisher.execute(
      {
        cookie: request.headers.cookie,
        authorization: request.headers.authorization,
        origin: request.headers.origin,
        csrfToken: request.headers['x-csrf-token'],
      },
      {
        ...route,
        commandId: command.command_id.toLowerCase(),
        operation: command.operation,
        expectedSubjectVersion: command.expected_subject_version,
        expectedDialogGeneration: command.expected_dialog_generation,
        expectedAccountGeneration: command.expected_account_generation,
        expectedEpoch: command.expected_epoch,
      },
      correlationId,
    );
    return MessageBoxProviderBoundaryResponse.parse({
      command_id: result.commandId,
      replayed: result.replayed,
      applied: result.applied,
      current: result.current,
    });
  }
  private route(params: unknown): Readonly<{ subjectId: string; conversationId: string }> {
    if (
      typeof params !== 'object' ||
      params === null ||
      !('id' in params) ||
      !('conversationId' in params)
    )
      throw new InvalidReadRequestError();
    const subject = MessageBoxUuid.safeParse(params.id);
    const conversation = MessageBoxUuid.safeParse(params.conversationId);
    if (!subject.success || !conversation.success) throw new InvalidReadRequestError();
    return {
      subjectId: subject.data.toLowerCase(),
      conversationId: conversation.data.toLowerCase(),
    };
  }
}

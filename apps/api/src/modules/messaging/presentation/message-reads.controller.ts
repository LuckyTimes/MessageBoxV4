import type { IncomingMessage } from 'node:http';
import {
  Body,
  Controller,
  Header,
  HttpCode,
  Inject,
  InternalServerErrorException,
  Param,
  Post,
  Req,
} from '@nestjs/common';
import {
  MessageBoxMarkReadRequest,
  MessageBoxMarkReadResponse,
  MessageBoxUuid,
} from '@app/contracts';
import { readHttpCorrelation } from '#platform/http/errors';
import { InvalidReadRequestError } from '../domain/message-reads.js';
import { MarkReadUseCase } from '../application/message-reads.js';

@Controller({ path: 'subjects', version: '1' })
export class MessageReadsController {
  constructor(@Inject(MarkReadUseCase) private readonly markRead: MarkReadUseCase) {}
  @Post(':id/read')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async mark(
    @Req() request: IncomingMessage,
    @Param('id') subjectId: unknown,
    @Body() body: unknown,
  ): Promise<MessageBoxMarkReadResponse> {
    const parsedSubject = MessageBoxUuid.safeParse(subjectId);
    const parsed = MessageBoxMarkReadRequest.safeParse(body);
    if (!parsedSubject.success || !parsed.success) throw new InvalidReadRequestError();
    const correlationId = readHttpCorrelation(request);
    if (!correlationId) throw new InternalServerErrorException();
    const result = await this.markRead.execute(
      Object.freeze({
        cookie: request.headers.cookie,
        authorization: request.headers.authorization,
        origin: request.headers.origin,
        csrfToken: request.headers['x-csrf-token'],
      }),
      {
        subjectId: parsedSubject.data,
        sessionId: parsed.data.session_id,
        dialogGeneration: parsed.data.dialog_generation,
        expectedAssignmentVersion: parsed.data.expected_assignment_version,
        messageIds: parsed.data.message_ids,
      },
      correlationId,
    );
    return MessageBoxMarkReadResponse.parse({
      subject_id: result.subjectId,
      session_id: result.sessionId,
      accepted_message_ids: result.acceptedMessageIds,
      unread_count: result.unreadCount,
    });
  }
}

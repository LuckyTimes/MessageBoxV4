import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  BadRequestException,
  Body,
  Controller,
  Header,
  HttpCode,
  Inject,
  NotFoundException,
  Post,
  Req,
  Res,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import {
  MessageBoxConversationResolveRequest,
  MessageBoxConversationResolveResponse,
} from '@app/contracts';
import { ResolveConversationMutation } from '../application/conversation-resolve-mutation.js';
import type { ConversationResolveRefusal } from '../domain/conversation-resolve.js';

function command(request: IncomingMessage, body: unknown): MessageBoxConversationResolveRequest {
  const mediaType = request.headers['content-type']?.split(';', 1)[0]?.trim().toLowerCase();
  if (mediaType !== 'application/json' || request.url?.includes('?'))
    throw new BadRequestException();
  const result = MessageBoxConversationResolveRequest.safeParse(body);
  if (!result.success) throw new BadRequestException();
  return result.data;
}

function refuse(reason: ConversationResolveRefusal['reason']): never {
  switch (reason) {
    case 'resource_unavailable':
      throw new NotFoundException();
    case 'unsupported_address':
      throw new UnprocessableEntityException();
    case 'provider_unavailable':
      throw new ServiceUnavailableException();
  }
}

@Controller({ path: 'conversations', version: '1' })
export class ConversationResolveController {
  constructor(
    @Inject(ResolveConversationMutation) private readonly resolve: ResolveConversationMutation,
  ) {}

  @Post('resolve')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async post(
    @Req() request: IncomingMessage,
    @Res({ passthrough: true }) response: ServerResponse,
    @Body() body: unknown,
  ): Promise<MessageBoxConversationResolveResponse> {
    const input = command(request, body);
    const disconnected = new AbortController();
    const onClose = (): void => {
      disconnected.abort();
    };
    response.once('close', onClose);
    if (response.destroyed) onClose();
    const signal = AbortSignal.any([disconnected.signal, AbortSignal.timeout(15_000)]);
    try {
      return await this.execute(request, input, signal);
    } finally {
      response.removeListener('close', onClose);
    }
  }

  private async execute(
    request: IncomingMessage,
    input: MessageBoxConversationResolveRequest,
    signal: AbortSignal,
  ): Promise<MessageBoxConversationResolveResponse> {
    const result = await this.resolve.execute(
      {
        cookie: request.headers.cookie,
        authorization: request.headers.authorization,
        origin: request.headers.origin,
        csrfToken: request.headers['x-csrf-token'],
      },
      input,
      signal,
    );
    if (result.status === 'unavailable') refuse(result.reason);
    return MessageBoxConversationResolveResponse.parse({
      status: result.status,
      conversation_id: result.conversationId,
      subject_id: result.subjectId,
    });
  }
}

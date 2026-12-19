import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import {
  MessageBoxCallMediaRenewResponse,
  MessageBoxCallMediaTicketRequest,
  MessageBoxCallMediaTicketResponse,
} from '@app/contracts';
import { CallMediaIngress } from '../application/call-media-ingress.js';
import type { CallMediaHeaders } from '../application/call-media-cabinet.js';

export function callMediaHeaders(request: IncomingMessage): CallMediaHeaders {
  const { origin, authorization, cookie, 'x-csrf-token': csrfToken } = request.headersDistinct;
  const scopeRevision = request.headersDistinct['x-messagebox-scope-revision'];
  return {
    origin: origin?.length === 1 ? origin[0] : undefined,
    authorization,
    scopeRevision: scopeRevision?.length === 1 ? scopeRevision[0] : scopeRevision,
    cookie: cookie?.join('; '),
    csrfToken: csrfToken?.join(', '),
  };
}

function parse(request: IncomingMessage, response: ServerResponse, body: unknown) {
  response.setHeader('Cache-Control', 'no-store');
  const input = MessageBoxCallMediaTicketRequest.safeParse(body);
  if (!input.success || request.url?.includes('?')) throw new BadRequestException();
  return input.data;
}

@Controller({ path: 'calls', version: '1' })
export class CallMediaController {
  constructor(private readonly media: CallMediaIngress) {}

  @Get(':callId/media/ws')
  plainGet(@Res({ passthrough: true }) response: ServerResponse): never {
    response.setHeader('Cache-Control', 'no-store');
    throw new BadRequestException();
  }

  @Post('media/ticket')
  @HttpCode(200)
  async ticket(
    @Req() request: IncomingMessage,
    @Res({ passthrough: true }) response: ServerResponse,
    @Body() body: unknown,
  ): Promise<MessageBoxCallMediaTicketResponse> {
    const input = parse(request, response, body);
    return MessageBoxCallMediaTicketResponse.parse(
      await this.media.ticket(callMediaHeaders(request), input),
    );
  }

  @Post('media/renew')
  @HttpCode(200)
  async renew(
    @Req() request: IncomingMessage,
    @Res({ passthrough: true }) response: ServerResponse,
    @Body() body: unknown,
  ): Promise<MessageBoxCallMediaRenewResponse> {
    const input = parse(request, response, body);
    return MessageBoxCallMediaRenewResponse.parse(
      await this.media.renew(callMediaHeaders(request), input),
    );
  }
}

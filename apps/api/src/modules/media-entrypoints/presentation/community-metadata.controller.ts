import { CabinetRequestFacade } from '#modules/integrations';
import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  MessageBoxCommunityMetadataRequest,
  MessageBoxCommunityMetadataResponse,
} from '@app/contracts';
import {
  BadRequestException,
  Body,
  Controller,
  Header,
  HttpCode,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { ReadCurrentCommunity } from '../application/community-metadata.use-case.js';

@Controller({ path: 'communities', version: '1' })
export class CommunityMetadataController {
  constructor(private readonly read: ReadCurrentCommunity) {}

  @Post(['discover', 'refresh'])
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async execute(
    @Req() request: IncomingMessage,
    @Res({ passthrough: true }) response: ServerResponse,
    @Body() body: unknown,
  ): Promise<MessageBoxCommunityMetadataResponse> {
    const parsed = MessageBoxCommunityMetadataRequest.safeParse(body);
    if (!parsed.success) throw new BadRequestException();
    const disconnect = new AbortController();
    const onClose = () => {
      if (!response.writableEnded) disconnect.abort();
    };
    response.once('close', onClose);
    if ((request.destroyed && !request.complete) || response.destroyed) disconnect.abort();
    const { account_id: accountId, root_id: rootId } = parsed.data;
    try {
      return MessageBoxCommunityMetadataResponse.parse(
        await this.read.execute(
          CabinetRequestFacade.headers(request),
          { accountId, rootId },
          AbortSignal.any([disconnect.signal, AbortSignal.timeout(35000)]),
        ),
      );
    } finally {
      response.removeListener('close', onClose);
    }
  }
}

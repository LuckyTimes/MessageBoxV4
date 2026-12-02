import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  BadRequestException,
  Controller,
  Get,
  Header,
  Param,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import { MessageBoxUuid, type MessageBoxProviderCapabilitiesResponse } from '@app/contracts';
import { z } from 'zod';
import { ReadProviderCapabilities } from '../application/read-provider-capabilities.use-case.js';

const paramsSchema = z.strictObject({ accountId: MessageBoxUuid });
const querySchema = z.strictObject({});
function validate(request: IncomingMessage, params: unknown, query: unknown): string {
  const parsed = paramsSchema.safeParse(params);
  if (
    !parsed.success ||
    !querySchema.safeParse(query).success ||
    request.headers['transfer-encoding'] !== undefined ||
    (request.headers['content-length'] !== undefined && request.headers['content-length'] !== '0')
  )
    throw new BadRequestException();
  return parsed.data.accountId;
}
@Controller({ path: 'provider-accounts', version: '1' })
export class ProviderContractController {
  constructor(private readonly read: ReadProviderCapabilities) {}
  @Get(':accountId/capabilities')
  @Header('Cache-Control', 'no-store')
  async capabilities(
    @Req() request: IncomingMessage,
    @Res({ passthrough: true }) response: ServerResponse,
    @Param() params: unknown,
    @Query() query: unknown,
  ): Promise<MessageBoxProviderCapabilitiesResponse> {
    const accountId = validate(request, params, query);
    const controller = new AbortController();
    const abort = (): void => {
      controller.abort();
    };
    const close = (): void => {
      if (!response.writableEnded) controller.abort();
    };
    request.once('aborted', abort);
    response.once('close', close);
    if ((request.destroyed && !request.complete) || response.destroyed) abort();
    try {
      return await this.read.execute(
        {
          cookie: request.headers.cookie,
          authorization: request.headers.authorization,
        },
        accountId,
        controller.signal,
      );
    } finally {
      request.removeListener('aborted', abort);
      response.removeListener('close', close);
    }
  }
}

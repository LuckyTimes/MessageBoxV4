import type { IncomingMessage, ServerResponse } from 'node:http';
import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  Patch,
  Req,
  Res,
} from '@nestjs/common';
import {
  PatchTelegramCompanySettingsRequest,
  type TelegramCompanySettingsResponse,
} from '@app/contracts';
import { readHttpCorrelation } from '#platform/http/errors';
import { TelegramCompanySettings } from '../application/telegram-company-settings.js';

function singleHeader(request: IncomingMessage, name: string): unknown {
  const values = request.headersDistinct[name];
  return values?.length === 1 ? values[0] : values;
}

@Controller({ path: 'settings/telegram-app', version: '1' })
export class TelegramCompanySettingsController {
  constructor(private readonly settings: TelegramCompanySettings) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  read(
    @Req() request: IncomingMessage,
    @Res({ passthrough: true }) response: ServerResponse,
  ): Promise<TelegramCompanySettingsResponse> {
    const length = request.headers['content-length'];
    if (
      request.headers['transfer-encoding'] !== undefined ||
      (length !== undefined && length !== '0')
    )
      throw new BadRequestException();
    return this.run(request, response, { mode: 'read' });
  }

  @Patch()
  @Header('Cache-Control', 'no-store')
  save(
    @Req() request: IncomingMessage,
    @Res({ passthrough: true }) response: ServerResponse,
    @Body() body: unknown,
  ): Promise<TelegramCompanySettingsResponse> {
    const result = PatchTelegramCompanySettingsRequest.safeParse(body);
    if (!result.success) throw new BadRequestException();
    return this.run(request, response, { mode: 'save', change: result.data });
  }

  private async run(
    request: IncomingMessage,
    response: ServerResponse,
    input:
      | Readonly<{ mode: 'read' }>
      | Readonly<{ mode: 'save'; change: PatchTelegramCompanySettingsRequest }>,
  ): Promise<TelegramCompanySettingsResponse> {
    if (request.url?.includes('?')) throw new BadRequestException();
    const controller = new AbortController();
    const disconnect = (): void => {
      if (!response.writableEnded) controller.abort();
    };
    response.once('close', disconnect);
    if (response.destroyed) disconnect();
    try {
      return await this.settings.execute({
        ...input,
        headers: {
          cookie: request.headers.cookie,
          authorization: singleHeader(request, 'authorization'),
          origin: singleHeader(request, 'origin'),
          csrfToken: singleHeader(request, 'x-csrf-token'),
        },
        correlationId: readHttpCorrelation(request) ?? randomUUID(),
        signal: controller.signal,
      });
    } finally {
      response.removeListener('close', disconnect);
    }
  }
}

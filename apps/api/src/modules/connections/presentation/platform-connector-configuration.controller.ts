import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  Param,
  Patch,
  Req,
  Res,
} from '@nestjs/common';
import { MessageBoxPlatformConnectorConfigurationResponse } from '@app/contracts';
import { ConfigurePlatformConnector } from '../application/platform-connector-configuration.js';

type ConfigurationInput = Readonly<{ key: unknown }> &
  (Readonly<{ mode: 'read' }> | Readonly<{ mode: 'save'; change: unknown }>);

@Controller({ path: 'platform/connectors/:provider/:connectorId/configuration', version: '1' })
export class PlatformConnectorConfigurationController {
  constructor(private readonly configuration: ConfigurePlatformConnector) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  read(
    @Req() request: IncomingMessage,
    @Res({ passthrough: true }) response: ServerResponse,
    @Param() key: unknown,
  ): Promise<MessageBoxPlatformConnectorConfigurationResponse> {
    const length = request.headers['content-length'];
    if (
      request.headers['transfer-encoding'] !== undefined ||
      (length !== undefined && length !== '0')
    )
      throw new BadRequestException();
    return this.run(request, response, { mode: 'read', key });
  }

  @Patch()
  @Header('Cache-Control', 'no-store')
  save(
    @Req() request: IncomingMessage,
    @Res({ passthrough: true }) response: ServerResponse,
    @Param() key: unknown,
    @Body() change: unknown,
  ): Promise<MessageBoxPlatformConnectorConfigurationResponse> {
    return this.run(request, response, { mode: 'save', key, change });
  }

  private async run(
    request: IncomingMessage,
    response: ServerResponse,
    input: ConfigurationInput,
  ): Promise<MessageBoxPlatformConnectorConfigurationResponse> {
    if (request.url?.includes('?')) throw new BadRequestException();
    const controller = new AbortController();
    const disconnect = (): void => {
      if (!response.writableEnded) controller.abort();
    };
    response.once('close', disconnect);
    if (response.destroyed) disconnect();
    try {
      const result = await this.configuration.execute(
        {
          ...input,
          headers: {
            cookie: request.headers.cookie,
            authorization: request.headers.authorization,
            origin: request.headers.origin,
            csrfToken: request.headers['x-csrf-token'],
          },
        },
        controller.signal,
      );
      return MessageBoxPlatformConnectorConfigurationResponse.parse(result);
    } finally {
      response.removeListener('close', disconnect);
    }
  }
}

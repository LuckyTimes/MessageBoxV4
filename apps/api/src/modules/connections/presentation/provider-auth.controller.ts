import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  Param,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { z } from 'zod';
import {
  type ProviderAuthActionResponse,
  type ProviderAuthStateResponse,
  ProviderAuthParams,
  StartProviderAuthRequest,
  RefreshProviderAuthRequest,
  RecoverProviderAuthRequest,
  SubmitProviderAuthCodeRequest,
  SubmitProviderAuthPasswordRequest,
  SetProviderAuthCredentialsRequest,
} from '@app/contracts';
import { ProviderAuthUseCase } from '../application/provider-auth.js';
import type { ProviderAuthCommand } from '../domain/provider-auth.js';

function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new BadRequestException();
  return result.data;
}
@Controller({ path: 'provider-accounts', version: '1' })
export class ProviderAuthController {
  constructor(private readonly auth: ProviderAuthUseCase) {}
  private async run(
    request: IncomingMessage,
    response: ServerResponse,
    input: Readonly<{ params: unknown; command?: ProviderAuthCommand }>,
  ) {
    const params = parse(ProviderAuthParams, input.params);
    if (request.url?.includes('?')) throw new BadRequestException();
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
      return await this.auth.execute({
        headers: {
          cookie: request.headers.cookie,
          authorization: request.headers.authorization,
          origin: request.headers.origin,
          csrfToken: request.headers['x-csrf-token'],
        },
        accountId: params.accountId.toLowerCase(),
        ...(input.command ? { command: input.command } : {}),
        signal: controller.signal,
      });
    } finally {
      request.removeListener('aborted', abort);
      response.removeListener('close', close);
    }
  }
  @Get(':accountId/auth')
  @Header('Cache-Control', 'no-store')
  async read(
    @Req() request: IncomingMessage,
    @Res({ passthrough: true }) response: ServerResponse,
    @Param() params: unknown,
  ): Promise<ProviderAuthStateResponse> {
    if (
      request.headers['transfer-encoding'] !== undefined ||
      (request.headers['content-length'] !== undefined && request.headers['content-length'] !== '0')
    )
      throw new BadRequestException();
    return (await this.run(request, response, { params })).state;
  }
  @Post(':accountId/auth/:action')
  @Header('Cache-Control', 'no-store')
  change(
    @Req() request: IncomingMessage,
    @Res({ passthrough: true }) response: ServerResponse,
    @Param() params: unknown,
    @Body() body: unknown,
  ): Promise<ProviderAuthActionResponse> {
    const route = parse(
      z.strictObject({
        accountId: z.uuid(),
        action: z.enum(['start', 'refresh', 'code', 'password', 'credentials', 'recover']),
      }),
      params,
    );
    return this.run(request, response, {
      params: { accountId: route.accountId },
      command: this.command(route.action, body),
    });
  }
  private command(action: ProviderAuthCommand['action'], body: unknown): ProviderAuthCommand {
    switch (action) {
      case 'start':
        return { action, ...parse(StartProviderAuthRequest, body) };
      case 'refresh':
        return { action, ...parse(RefreshProviderAuthRequest, body) };
      case 'recover':
        return { action, ...parse(RecoverProviderAuthRequest, body) };
      case 'code': {
        const input = parse(SubmitProviderAuthCodeRequest, body);
        return {
          action,
          expectedRevision: input.expectedRevision,
          attemptId: input.attemptId,
          value: input.code,
        };
      }
      case 'password': {
        const input = parse(SubmitProviderAuthPasswordRequest, body);
        return {
          action,
          expectedRevision: input.expectedRevision,
          attemptId: input.attemptId,
          value: input.password,
        };
      }
      case 'credentials': {
        const input = parse(SetProviderAuthCredentialsRequest, body);
        return {
          action,
          expectedRevision: input.expectedRevision,
          appId: input.appId,
          value: input.appHash,
        };
      }
    }
  }
}

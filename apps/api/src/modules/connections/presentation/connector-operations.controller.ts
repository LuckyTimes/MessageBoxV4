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
import {
  MessageBoxConnectorLogPageResponse,
  MessageBoxConnectorLogQuery,
  MessageBoxProviderAccountHealthResponse,
  MessageBoxUuid,
} from '@app/contracts';
import { z } from 'zod';
import { ReadConnectorOperations } from '../application/connector-operations.js';
import { ConnectorDiagnosticsUnavailableError } from '../domain/connector-operations.js';

const paramsSchema = z.strictObject({ accountId: MessageBoxUuid });
const healthQuery = z.strictObject({});

function validate<T>(
  request: IncomingMessage,
  params: unknown,
  query: unknown,
  schema: z.ZodType<T>,
): { accountId: string; query: T } {
  const path = paramsSchema.safeParse(params);
  const input = schema.safeParse(query);
  const length = request.headers['content-length'];
  if (
    !path.success ||
    !input.success ||
    request.headers['transfer-encoding'] !== undefined ||
    (length !== undefined && length !== '0')
  )
    throw new BadRequestException();
  return { accountId: path.data.accountId, query: input.data };
}

type Headers = Parameters<ReadConnectorOperations['health']>[0];
async function whileConnected<T>(
  request: IncomingMessage,
  response: ServerResponse,
  read: (headers: Headers, signal: AbortSignal) => Promise<T>,
): Promise<T> {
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
    const result = await read(
      { cookie: request.headers.cookie, authorization: request.headers.authorization },
      controller.signal,
    );
    if (controller.signal.aborted) throw new ConnectorDiagnosticsUnavailableError();
    return result;
  } finally {
    request.removeListener('aborted', abort);
    response.removeListener('close', close);
  }
}

@Controller({ path: 'provider-accounts', version: '1' })
export class ConnectorOperationsController {
  constructor(private readonly operations: ReadConnectorOperations) {}

  @Get(':accountId/health')
  @Header('Cache-Control', 'no-store')
  async health(
    @Req() request: IncomingMessage,
    @Res({ passthrough: true }) response: ServerResponse,
    @Param() params: unknown,
    @Query() query: unknown,
  ): Promise<MessageBoxProviderAccountHealthResponse> {
    const input = validate(request, params, query, healthQuery);
    const { accountId, provider, connected, runtimeReadiness } = await whileConnected(
      request,
      response,
      (headers, signal) => this.operations.healthStatus(headers, input.accountId, signal),
    );
    return MessageBoxProviderAccountHealthResponse.parse({
      accountId,
      provider,
      connected,
      runtimeReadiness,
    });
  }

  @Get(':accountId/logs')
  @Header('Cache-Control', 'no-store')
  async logs(
    @Req() request: IncomingMessage,
    @Res({ passthrough: true }) response: ServerResponse,
    @Param() params: unknown,
    @Query() query: unknown,
  ): Promise<MessageBoxConnectorLogPageResponse> {
    const input = validate(request, params, query, MessageBoxConnectorLogQuery);
    const result = await whileConnected(request, response, (headers, signal) =>
      this.operations.logs(headers, input.accountId, input.query, signal),
    );
    return MessageBoxConnectorLogPageResponse.parse(result);
  }
}

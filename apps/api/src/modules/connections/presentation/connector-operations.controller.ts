import { CabinetRequestFacade } from '#modules/integrations';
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
  MessageBoxProviderAccountHealthQuery,
  MessageBoxProviderAccountHealthResponse,
  MessageBoxProviderAccountHealthWithHistoryResponse,
  MessageBoxUuid,
} from '@app/contracts';
import { z } from 'zod';
import { ReadConnectorOperations } from '../application/connector-operations.js';
import { ConnectorDiagnosticsUnavailableError } from '../domain/connector-operations.js';

const paramsSchema = z.strictObject({ accountId: MessageBoxUuid });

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
    const result = await read(CabinetRequestFacade.headers(request), controller.signal);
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
  ): Promise<
    MessageBoxProviderAccountHealthResponse | MessageBoxProviderAccountHealthWithHistoryResponse
  > {
    const { accountId, query: input } = validate(
      request,
      params,
      query,
      MessageBoxProviderAccountHealthQuery,
    );
    return whileConnected(request, response, async (headers, signal) =>
      input.include === 'history'
        ? MessageBoxProviderAccountHealthWithHistoryResponse.parse(
            await this.operations.healthWithHistory(headers, accountId, signal),
          )
        : MessageBoxProviderAccountHealthResponse.parse(
            await this.operations.healthStatus(headers, accountId, signal),
          ),
    );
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

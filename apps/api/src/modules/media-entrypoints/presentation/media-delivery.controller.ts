import type { IncomingMessage, ServerResponse } from 'node:http';
import { BadRequestException, Controller, Get, Head, Param, Query, Req, Res } from '@nestjs/common';
import {
  MediaDeliveryParams,
  MediaDeliveryQuery,
  MediaDeliveryStateResponse,
  MediaDeliveryRangeError,
} from '@app/contracts';
import { LocalCookieAuthenticationFacade } from '#modules/identity';
import { InvalidMediaRangeError } from '#modules/media';
import { DeliverMedia } from '../application/media-delivery.js';
import type { DeliveryTarget } from '../application/media-delivery-authority.js';
import { MediaDeliveryResponse } from './media-delivery-response.js';
export const mediaDeliveryDescribePath = ':subjectId/attachments/:attachmentId';

export function setMediaDeliveryPrivacyHeaders(response: ServerResponse): void {
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('X-Content-Type-Options', 'nosniff');
}

function target(request: IncomingMessage, params: unknown, query: unknown): DeliveryTarget {
  const path = MediaDeliveryParams.safeParse(params);
  const input = MediaDeliveryQuery.safeParse(query);
  const entries = [...new URL(request.url ?? '/', 'http://media.invalid').searchParams.keys()];
  if (
    !path.success ||
    !input.success ||
    new Set(entries).size !== entries.length ||
    request.headers['transfer-encoding'] !== undefined ||
    (request.headers['content-length'] !== undefined && request.headers['content-length'] !== '0')
  )
    throw new BadRequestException();
  return {
    subjectId: path.data.subjectId.toLowerCase(),
    attachmentId: path.data.attachmentId.toLowerCase(),
    expectedGeneration: input.data.dialog_generation,
    messageId: input.data.message_id?.toLowerCase() ?? null,
  };
}
function rangeHeader(request: IncomingMessage): string | undefined {
  if (request.method === 'HEAD' || request.headers['if-range'] !== undefined) return undefined;
  const value = request.headers.range;
  return Array.isArray(value) ? value.join(',') : value;
}
export abstract class CabinetMediaDeliveryHttp {
  abstract describe(
    request: IncomingMessage,
    response: ServerResponse,
    target: DeliveryTarget,
  ): Promise<void>;
  abstract content(
    request: IncomingMessage,
    response: ServerResponse,
    target: DeliveryTarget,
  ): Promise<void>;
}

@Controller({ path: 'subjects', version: '1' })
export class MediaDeliveryController {
  constructor(
    private readonly authentication: LocalCookieAuthenticationFacade,
    private readonly delivery: DeliverMedia,
    private readonly response: MediaDeliveryResponse,
    private readonly cabinet: CabinetMediaDeliveryHttp,
  ) {}
  @Get(mediaDeliveryDescribePath)
  async describe(
    @Req() request: IncomingMessage,
    @Res() response: ServerResponse,
    @Param() params: unknown,
    @Query() query: unknown,
  ): Promise<void> {
    setMediaDeliveryPrivacyHeaders(response);
    const input = target(request, params, query);
    if (request.method === 'GET' && request.headersDistinct['authorization'] !== undefined)
      return this.cabinet.describe(request, response, input);
    const proof = await this.authentication.verify({
      cookie: request.headers.cookie,
      authorization: request.headers.authorization,
    });
    if (request.method !== 'GET') throw new BadRequestException();
    await this.delivery.describe(proof, input, (state) => {
      setMediaDeliveryPrivacyHeaders(response);
      response.setHeader('Content-Type', 'application/json');
      response.end(JSON.stringify(MediaDeliveryStateResponse.parse(state)));
    });
  }
  @Head(':subjectId/attachments/:attachmentId/content')
  async head(
    @Req() request: IncomingMessage,
    @Res() response: ServerResponse,
    @Param() params: unknown,
    @Query() query: unknown,
  ): Promise<void> {
    return this.content(request, response, params, query);
  }
  @Get(':subjectId/attachments/:attachmentId/content')
  async content(
    @Req() request: IncomingMessage,
    @Res() response: ServerResponse,
    @Param() params: unknown,
    @Query() query: unknown,
  ): Promise<void> {
    setMediaDeliveryPrivacyHeaders(response);
    const input = target(request, params, query);
    if (request.headersDistinct['authorization'] !== undefined)
      return this.cabinet.content(request, response, input);
    const abort = new AbortController();
    const close = () => {
      if (!response.writableFinished) abort.abort();
    };
    request.on('aborted', close);
    response.on('close', close);
    try {
      const proof = await this.authentication.verify(
        {
          cookie: request.headers.cookie,
          authorization: request.headers.authorization,
        },
        abort.signal,
      );
      const active = await this.delivery.open(proof, {
        target: input,
        range: rangeHeader(request),
        signal: abort.signal,
      });
      await this.response.send(response, active, {
        signal: abort.signal,
        head: request.method === 'HEAD',
      });
    } catch (error) {
      failDelivery(response, error, abort.signal);
    } finally {
      request.off('aborted', close);
      response.off('close', close);
    }
  }
}

function failDelivery(response: ServerResponse, error: unknown, signal: AbortSignal): void {
  if (signal.aborted || response.headersSent) {
    response.destroy();
    return;
  }
  if (!(error instanceof InvalidMediaRangeError)) throw error;
  response.statusCode = 416;
  setMediaDeliveryPrivacyHeaders(response);
  response.setHeader('Content-Range', 'bytes */' + String(error.total));
  response.setHeader('Content-Type', 'application/json');
  response.end(
    JSON.stringify(
      MediaDeliveryRangeError.parse({
        code: error.code,
        message: error.message,
      }),
    ),
  );
}

import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  BadRequestException,
  Controller,
  Get,
  Head,
  Injectable,
  Param,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import {
  MediaDeliveryParams,
  MediaDeliveryQuery,
  MediaDeliveryRangeError,
  MediaDeliveryStateResponse,
} from '@app/contracts';
import { sendMediaDelivery, type CabinetMediaDeliveryHttp } from '#modules/media-entrypoints';
import { CabinetBrowserPolicy } from '../application/cabinet-browser-policy.js';
import {
  IframeAttachmentDelivery,
  type IframeMediaTarget,
} from '../application/dialog-attachment-delivery.js';

const attachment = 'attachments/:attachmentId';
const content = attachment + '/content';

function dialogTarget(request: IncomingMessage, id: unknown, query: unknown): IframeMediaTarget {
  const attachmentId = MediaDeliveryParams.shape.attachmentId.safeParse(id);
  const input = MediaDeliveryQuery.safeParse(query);
  const entries = [...new URL(request.url ?? '/', 'http://media.invalid').searchParams.keys()];
  const length = request.headers['content-length'] ?? '0';
  if (
    !attachmentId.success ||
    !input.success ||
    new Set(entries).size !== entries.length ||
    request.headers['transfer-encoding'] !== undefined ||
    length !== '0'
  )
    throw new BadRequestException();
  return {
    attachmentId: attachmentId.data.toLowerCase(),
    subjectId: null,
    expectedGeneration: input.data.dialog_generation,
    messageId: input.data.message_id?.toLowerCase() ?? null,
  };
}

function dialogHeaders(request: IncomingMessage) {
  const fields = request.headersDistinct;
  const revisions = fields['x-messagebox-scope-revision'] ?? [];
  if (revisions.length > 1) throw new BadRequestException();
  return {
    authorization: fields['authorization']?.length === 1 ? fields['authorization'][0] : undefined,
    cookie: fields['cookie'],
    revision: revisions[0],
  };
}

function rangeHeader(request: IncomingMessage): string | undefined {
  if (request.method === 'HEAD' || request.headers['if-range'] !== undefined) return undefined;
  return request.headersDistinct['range']?.join(',');
}

async function untilClosed(response: ServerResponse, work: (signal: AbortSignal) => Promise<void>) {
  const abort = new AbortController();
  const close = () => {
    if (!response.writableFinished) abort.abort();
  };
  response.once('close', close);
  if (response.destroyed) abort.abort();
  try {
    await work(abort.signal);
  } catch (error) {
    if (!response.headersSent && !abort.signal.aborted) throw error;
    response.destroy();
  } finally {
    response.off('close', close);
  }
}

@Injectable()
export class IframeAttachmentHttp implements CabinetMediaDeliveryHttp {
  constructor(
    private readonly delivery: IframeAttachmentDelivery,
    private readonly browser: CabinetBrowserPolicy,
  ) {}

  async describe(
    request: IncomingMessage,
    response: ServerResponse,
    target: IframeMediaTarget,
  ): Promise<void> {
    if (target.subjectId !== null) this.browser.requireAttachmentRead(request);
    const input = { target, headers: dialogHeaders(request) };
    await untilClosed(response, (signal) =>
      this.delivery.describe({ ...input, signal }, (state) => {
        response.setHeader('Content-Type', 'application/json');
        response.end(JSON.stringify(MediaDeliveryStateResponse.parse(state)));
      }),
    );
  }

  async content(
    request: IncomingMessage,
    response: ServerResponse,
    target: IframeMediaTarget,
  ): Promise<void> {
    if (target.subjectId !== null) this.browser.requireAttachmentRead(request);
    const input = { target, headers: dialogHeaders(request) };
    const head = request.method === 'HEAD';
    await untilClosed(response, (signal) =>
      this.delivery.content(
        { ...input, signal },
        { method: head ? 'HEAD' : 'GET', range: rangeHeader(request) },
        {
          send: (prepared, publish) =>
            sendMediaDelivery(response, prepared, { head, signal, publish }),
          unsatisfiable: (error) => {
            response.statusCode = 416;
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
          },
        },
      ),
    );
  }
}

@Controller({ path: 'dialog-embed', version: '1' })
export class DialogAttachmentDeliveryController {
  constructor(private readonly delivery: IframeAttachmentHttp) {}

  @Get(attachment)
  async describe(
    @Req() request: IncomingMessage,
    @Res() response: ServerResponse,
    @Param('attachmentId') id: unknown,
    @Query() query: unknown,
  ): Promise<void> {
    return this.delivery.describe(request, response, dialogTarget(request, id, query));
  }

  @Head(content)
  async head(
    @Req() request: IncomingMessage,
    @Res() response: ServerResponse,
    @Param('attachmentId') id: unknown,
    @Query() query: unknown,
  ): Promise<void> {
    return this.content(request, response, id, query);
  }

  @Get(content)
  async content(
    @Req() request: IncomingMessage,
    @Res() response: ServerResponse,
    @Param('attachmentId') id: unknown,
    @Query() query: unknown,
  ): Promise<void> {
    return this.delivery.content(request, response, dialogTarget(request, id, query));
  }
}

import { Req } from '@nestjs/common';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { readDialogBindingRequestPhones } from '#modules/messaging';
import { MessageBoxDialogCurrentResponse } from '@app/contracts';
import { Query } from '@nestjs/common';
import {
  MessageBoxHistoryQuery,
  MessageBoxHistoryResponse,
  MessageBoxHistoryResponseWithCalls,
} from '@app/contracts';
import { z } from 'zod';
import { DialogTransfer } from '../application/dialog-transfer.js';
import { MessageBoxDialogTransferRequest, MessageBoxDialogTransferResponse } from '@app/contracts';
import { DialogCommunityOpen } from '../application/dialog-community-open.js';
import { DialogBinding } from '../application/dialog-binding.js';
import { MessageBoxDialogBindRequest, MessageBoxDialogBindResponse } from '@app/contracts';
import {
  Controller,
  Post,
  Get,
  Header,
  Headers,
  Body,
  Res,
  HttpCode,
  UseInterceptors,
  BadRequestException,
} from '@nestjs/common';
import {
  MessageBoxDialogLaunchRequest,
  MessageBoxDialogCommunityOpenRequest,
  MessageBoxDialogCommunityTreeQuery,
  MessageBoxDialogCommunityTreeResponse,
  MessageBoxDialogCommunityOpenResponse,
  MessageBoxDialogSdkConfirmRequestV1,
  MessageBoxDialogExchangeRequest,
  MessageBoxDialogLaunchResponse,
  MessageBoxDialogExchangeResponse,
  MessageBoxDialogSnapshotResponse,
} from '@app/contracts';
import { DialogEmbedUseCase, type DialogHeaders } from '../application/dialog-embed-api.js';
import { CabinetBrowserPolicy } from '../application/cabinet-browser-policy.js';
import { CabinetSsoPrivacy } from './cabinet-sso-privacy.js';
@UseInterceptors(CabinetSsoPrivacy)
@Controller({ path: 'dialog-embed', version: '1' })
export class DialogEmbedController {
  constructor(
    private readonly useCase: DialogEmbedUseCase,
    private readonly browser: CabinetBrowserPolicy,
    private readonly binding: DialogBinding,
    private readonly transfer: DialogTransfer,
  ) {}
  @Post('launch')
  @Header('Cache-Control', 'no-store')
  async launch(@Req() request: IncomingMessage, @Body() raw: unknown): Promise<unknown> {
    return MessageBoxDialogLaunchResponse.parse(
      await this.useCase.launch(
        this.s2sHeaders(request),
        parse(MessageBoxDialogLaunchRequest, raw),
      ),
    );
  }
  @Post('sdk-launch')
  async sdkLaunch(
    @Req() request: IncomingMessage,
    @Query() query: unknown,
    @Body() raw: unknown,
  ): Promise<unknown> {
    parse(z.strictObject({}), query);
    return MessageBoxDialogLaunchResponse.parse(
      await this.useCase.launch(
        this.s2sHeaders(request),
        parse(MessageBoxDialogLaunchRequest, raw),
        'sdk-launch',
      ),
    );
  }
  @Post('sdk-confirm')
  @HttpCode(204)
  async sdkConfirm(
    @Req() request: IncomingMessage,
    @Query() query: unknown,
    @Body() raw: unknown,
  ): Promise<void> {
    parse(z.strictObject({}), query);
    await this.useCase.confirmSdk(
      this.s2sHeaders(request),
      parse(MessageBoxDialogSdkConfirmRequestV1, raw),
    );
  }
  @Post('exchange')
  @HttpCode(200)
  async exchange(@Headers() h: Record<string, unknown>, @Body() raw: unknown): Promise<unknown> {
    this.browser.require(h['origin']);
    return MessageBoxDialogExchangeResponse.parse(
      await this.useCase.exchange(this.headers(h), parse(MessageBoxDialogExchangeRequest, raw)),
    );
  }
  @Get('snapshot')
  async snapshot(@Req() request: IncomingMessage, @Query() raw: unknown): Promise<unknown> {
    parse(z.strictObject({}), raw);
    this.browser.requireDialogRead(request);
    return MessageBoxDialogSnapshotResponse.parse(
      await this.useCase.snapshot(this.headers(request.headers)),
    );
  }
  @Post('bind')
  @HttpCode(200)
  async bind(
    @Headers() h: Record<string, unknown>,
    @Body() raw: unknown,
    @Req() request: IncomingMessage,
  ): Promise<unknown> {
    this.browser.require(h['origin']);
    const input = parse(MessageBoxDialogBindRequest, raw),
      target = input.binding.target;
    const phones =
      target.kind === 'new'
        ? readDialogBindingRequestPhones(request, raw, target.phones)
        : undefined;
    return MessageBoxDialogBindResponse.parse(
      await this.binding.execute(this.headers(h), input, phones),
    );
  }
  @Post('transfer')
  @HttpCode(200)
  async transferDialog(
    @Headers() h: Record<string, unknown>,
    @Body() raw: unknown,
  ): Promise<unknown> {
    this.browser.require(h['origin']);
    return MessageBoxDialogTransferResponse.parse(
      await this.transfer.execute(this.headers(h), parse(MessageBoxDialogTransferRequest, raw)),
    );
  }
  @Get('history')
  async history(@Req() request: IncomingMessage, @Query() raw: unknown): Promise<unknown> {
    this.browser.requireDialogRead(request);
    const query = parse(MessageBoxHistoryQuery, raw);
    const history = await this.useCase.history(this.headers(request.headers), query);
    return query.include_calls === '1'
      ? MessageBoxHistoryResponseWithCalls.parse(history)
      : MessageBoxHistoryResponse.parse(history);
  }
  @Get('current')
  async current(@Req() request: IncomingMessage, @Query() raw: unknown): Promise<unknown> {
    this.browser.requireDialogRead(request);
    parse(z.strictObject({}), raw);
    return MessageBoxDialogCurrentResponse.parse(
      await this.useCase.current(this.headers(request.headers)),
    );
  }
  private s2sHeaders(request: IncomingMessage): DialogHeaders {
    const headers = this.headers(request.headers);
    return {
      ...headers,
      authorization:
        request.headersDistinct['authorization']?.length === 1 ? headers.authorization : undefined,
    };
  }
  private headers(h: Record<string, unknown>): DialogHeaders {
    return {
      authorization: h['authorization'],
      cookie: h['cookie'],
      revision: h['x-messagebox-scope-revision'],
    };
  }
}
@UseInterceptors(CabinetSsoPrivacy)
@Controller({ path: 'dialog-embed', version: '1' })
export class DialogCommunityOpenController {
  constructor(
    private readonly browser: CabinetBrowserPolicy,
    private readonly community: DialogCommunityOpen,
  ) {}

  @Get('community/tree')
  async readCommunity(
    @Req() request: IncomingMessage,
    @Res({ passthrough: true }) response: ServerResponse,
    @Query() raw: unknown,
  ): Promise<MessageBoxDialogCommunityTreeResponse> {
    this.browser.requireDialogRead(request);
    const input = parse(MessageBoxDialogCommunityTreeQuery, raw);
    const abort = new AbortController();
    const close = () => {
      abort.abort();
    };
    response.once('close', close);
    if (response.destroyed) abort.abort();
    try {
      return MessageBoxDialogCommunityTreeResponse.parse(
        await this.community.projection(
          {
            authorization: request.headers.authorization,
            cookie: request.headers.cookie,
            revision: request.headers['x-messagebox-scope-revision'],
          },
          input,
          abort.signal,
        ),
      );
    } finally {
      response.off('close', close);
    }
  }

  @Post('community/open')
  @HttpCode(200)
  async openCommunity(
    @Req() request: IncomingMessage,
    @Res({ passthrough: true }) response: ServerResponse,
    @Body() raw: unknown,
  ): Promise<MessageBoxDialogCommunityOpenResponse> {
    if (request.url !== '/api/v1/dialog-embed/community/open') throw new BadRequestException();
    const [origin, duplicateOrigin] = request.headersDistinct['origin'] ?? [];
    this.browser.require(duplicateOrigin === undefined ? origin : undefined);
    const input = parse(MessageBoxDialogCommunityOpenRequest, raw);
    const revision = request.headersDistinct['x-messagebox-scope-revision'];
    const abort = new AbortController();
    const close = () => {
      abort.abort();
    };
    response.once('close', close);
    if (response.destroyed) abort.abort();
    try {
      return await this.community.execute(
        {
          authorization:
            request.headersDistinct['authorization']?.length === 1
              ? request.headers.authorization
              : undefined,
          cookie: request.headers.cookie,
          revision: revision?.length === 1 ? revision[0] : undefined,
        },
        input,
        abort.signal,
      );
    } finally {
      response.off('close', close);
    }
  }
}
function parse<T>(
  schema: Readonly<{ safeParse: (v: unknown) => { success: true; data: T } | { success: false } }>,
  raw: unknown,
): T {
  const r = schema.safeParse(raw);
  if (!r.success) throw new BadRequestException();
  return r.data;
}

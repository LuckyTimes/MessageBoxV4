import type { IncomingMessage } from 'node:http';
import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Inject,
  Param,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { LocalCookieAuthenticationFacade } from '#modules/identity';
import {
  DialogTransferFacade,
  ConfirmChannelConsentFacade,
  TransferStateFacade,
} from '../application/dialog-transfer.js';
import {
  transferTarget,
  assertTransferGetPayload,
  transferHeaders,
  transferCommand,
  consentCommand,
  transferStateJson,
  transferResultJson,
  consentResultJson,
} from './dialog-transfer-mapper.js';

@Controller({ path: 'subjects/:id', version: '1' })
export class DialogTransferController {
  constructor(
    @Inject(LocalCookieAuthenticationFacade)
    private readonly authentication: LocalCookieAuthenticationFacade,
    @Inject(DialogTransferFacade) private readonly transfers: DialogTransferFacade,
    @Inject(ConfirmChannelConsentFacade) private readonly consents: ConfirmChannelConsentFacade,
    @Inject(TransferStateFacade) private readonly states: TransferStateFacade,
  ) {}
  @Get('transfer-state')
  @Header('Content-Type', 'application/json')
  @Header('Cache-Control', 'no-store')
  async get(
    @Req() request: IncomingMessage,
    @Param() params: unknown,
    @Query() query: unknown,
  ): Promise<string> {
    const id = transferTarget(params, query);
    assertTransferGetPayload(request);
    const proof = await this.authentication.verify({
      cookie: request.headers.cookie,
      authorization: request.headers.authorization,
    });
    return transferStateJson(await this.states.execute(proof, id));
  }
  @Post('transfers')
  @HttpCode(200)
  @Header('Content-Type', 'application/json')
  @Header('Cache-Control', 'no-store')
  async transfer(
    @Req() request: IncomingMessage,
    @Param() params: unknown,
    @Query() query: unknown,
    @Body() body: unknown,
  ): Promise<string> {
    const id = transferTarget(params, query);
    return transferResultJson(
      await this.transfers.execute(transferHeaders(request), transferCommand(id, body)),
    );
  }
  @Post('channel-consents')
  @HttpCode(200)
  @Header('Content-Type', 'application/json')
  @Header('Cache-Control', 'no-store')
  async consent(
    @Req() request: IncomingMessage,
    @Param() params: unknown,
    @Query() query: unknown,
    @Body() body: unknown,
  ): Promise<string> {
    const id = transferTarget(params, query);
    return consentResultJson(
      await this.consents.execute(transferHeaders(request), consentCommand(id, body)),
    );
  }
}

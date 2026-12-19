import type { IncomingMessage } from 'node:http';
import { BadRequestException, Controller, Get, Header, Query, Req } from '@nestjs/common';
import { MessageBoxDialogListQuery, MessageBoxDialogListResponse } from '@app/contracts';
import { PrivateDeliveryCredentials } from '../application/private-delivery-credentials.js';
import { LocalCookieAuthenticationFacade } from '#modules/identity';
import { ListDialogsUseCase } from '../application/list-dialogs.use-case.js';

@Controller({ path: 'subjects', version: '1' })
export class DialogListController {
  constructor(
    private readonly credentials: PrivateDeliveryCredentials,
    private readonly authentication: LocalCookieAuthenticationFacade,
    private readonly dialogs: ListDialogsUseCase,
  ) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  async list(
    @Req() request: IncomingMessage,
    @Query() query: unknown,
  ): Promise<MessageBoxDialogListResponse> {
    const parsed = MessageBoxDialogListQuery.safeParse(query);
    if (!parsed.success) throw new BadRequestException();
    if (
      request.headers['transfer-encoding'] !== undefined ||
      (request.headers['content-length'] !== undefined && request.headers['content-length'] !== '0')
    )
      throw new BadRequestException();
    const proof = await this.credentials.verifyWorkspaceRead(request, this.authentication);
    const result = await this.dialogs.execute(proof, {
      mode: parsed.data.mode,
      groupIds: parsed.data.group_ids,
      accountId: parsed.data.account_id ?? null,
      q: parsed.data.q,
      cursor: parsed.data.cursor,
    });
    return MessageBoxDialogListResponse.parse(result);
  }
}

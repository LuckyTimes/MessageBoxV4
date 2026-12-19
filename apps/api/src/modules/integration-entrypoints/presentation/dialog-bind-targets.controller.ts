import type { IncomingMessage } from 'node:http';
import { BadRequestException, Controller, Get, Query, Req, UseInterceptors } from '@nestjs/common';
import {
  MessageBoxDialogBindTargetsQuery,
  MessageBoxDialogBindTargetsResponse,
} from '@app/contracts';
import { CabinetBrowserPolicy } from '../application/cabinet-browser-policy.js';
import { DialogBindTargets } from '../application/dialog-bind-targets.js';
import { CabinetSsoPrivacy } from './cabinet-sso-privacy.js';

@UseInterceptors(CabinetSsoPrivacy)
@Controller({ path: 'dialog-embed/bind-targets', version: '1' })
export class DialogBindTargetsController {
  constructor(
    private readonly browser: CabinetBrowserPolicy,
    private readonly targets: DialogBindTargets,
  ) {}

  @Get()
  async list(
    @Req() request: IncomingMessage,
    @Query() query: unknown,
  ): Promise<MessageBoxDialogBindTargetsResponse> {
    this.browser.requireDialogRead(request);
    const parsed = MessageBoxDialogBindTargetsQuery.safeParse(query);
    if (!parsed.success) throw new BadRequestException();
    return MessageBoxDialogBindTargetsResponse.parse(
      await this.targets.read(
        {
          authorization: request.headers.authorization,
          cookie: request.headers.cookie,
          revision: request.headers['x-messagebox-scope-revision'],
        },
        parsed.data,
      ),
    );
  }
}

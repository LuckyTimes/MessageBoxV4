import { CabinetRequestFacade } from '#modules/integrations';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { BadRequestException, Controller, Get, Header, Query, Req, Res } from '@nestjs/common';
import { MessageBoxCurrentAccessResponse, MessageBoxResolveAccountsResponse } from '@app/contracts';
import { CurrentAccessUseCase } from '../application/current-access.use-case.js';

@Controller({ path: 'access', version: '1' })
export class AccessPolicyController {
  constructor(private readonly current: CurrentAccessUseCase) {}
  @Get('current')
  @Header('Cache-Control', 'no-store')
  async getCurrent(
    @Req() request: IncomingMessage,
    @Query('projection') projection: unknown,
    @Res({ passthrough: true }) response: ServerResponse,
  ): Promise<MessageBoxCurrentAccessResponse | MessageBoxResolveAccountsResponse> {
    if (projection !== undefined) {
      if (projection !== 'resolve-accounts') throw new BadRequestException();
      const disconnected = new AbortController();
      const onClose = (): void => {
        disconnected.abort();
      };
      response.once('close', onClose);
      if (response.destroyed) onClose();
      try {
        const signal = AbortSignal.any([disconnected.signal, AbortSignal.timeout(15_000)]);
        return MessageBoxResolveAccountsResponse.parse(
          await this.current.resolveAccounts(CabinetRequestFacade.headers(request), signal),
        );
      } finally {
        response.removeListener('close', onClose);
      }
    }
    const { cookie, authorization } = request.headers;
    return MessageBoxCurrentAccessResponse.parse(
      await this.current.execute({ cookie, authorization }),
    );
  }
}

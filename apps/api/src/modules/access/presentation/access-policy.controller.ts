import { Controller, Get, Header, Headers } from '@nestjs/common';
import { MessageBoxCurrentAccessResponse } from '@app/contracts';
import { CurrentAccessUseCase } from '../application/current-access.use-case.js';

@Controller({ path: 'access', version: '1' })
export class AccessPolicyController {
  constructor(private readonly current: CurrentAccessUseCase) {}
  @Get('current')
  @Header('Cache-Control', 'no-store')
  async getCurrent(
    @Headers('cookie') cookie: unknown,
    @Headers('authorization') authorization: unknown,
  ): Promise<MessageBoxCurrentAccessResponse> {
    return MessageBoxCurrentAccessResponse.parse(
      await this.current.execute({ cookie, authorization }),
    );
  }
}

import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Post,
  Query,
  Req,
  Res,
  BadRequestException,
  InternalServerErrorException,
} from '@nestjs/common';
import {
  MessageBoxCurrentRevocationQuery,
  MessageBoxCurrentRevocationResponse,
  MessageBoxRevokeAccessRequest,
  MessageBoxRevocationResponse,
} from '@app/contracts';
import { AppConfig } from '#platform/config/app-config';
import { readHttpCorrelation } from '#platform/http/errors';
import type { LocalMutationHeaders } from '#modules/identity';
import { RevocationHttpUseCase } from '../application/revocation-http.use-case.js';
import { CurrentRevocationUseCase } from '../application/current-revocation.use-case.js';

@Controller({ path: 'revocations', version: '1' })
export class RevocationController {
  constructor(
    private readonly current: CurrentRevocationUseCase,
    private readonly mutation: RevocationHttpUseCase,
    private readonly config: AppConfig,
  ) {}
  @Get('current')
  @Header('Cache-Control', 'no-store')
  async getCurrent(
    @Req() request: IncomingMessage,
    @Query() query: unknown,
  ): Promise<MessageBoxCurrentRevocationResponse> {
    if (!MessageBoxCurrentRevocationQuery.safeParse(query).success) throw new BadRequestException();
    return MessageBoxCurrentRevocationResponse.parse(await this.current.execute(headers(request)));
  }
  @Post()
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async revoke(
    @Req() request: IncomingMessage,
    @Body() body: unknown,
    @Res({ passthrough: true }) response: ServerResponse,
  ): Promise<MessageBoxRevocationResponse> {
    const parsed = MessageBoxRevokeAccessRequest.safeParse(body);
    if (!parsed.success) throw new BadRequestException();
    const result = await this.mutation.execute(
      headers(request),
      {
        userId: parsed.data.userId,
        expectedConfigVersion: BigInt(parsed.data.expectedConfigVersion),
      },
      correlation(request),
    );
    if (result.expireSession) {
      const secure = this.config.localAuthPublicOrigin?.startsWith('https://') === true;
      response.setHeader(
        'Set-Cookie',
        'mb_session=; Path=/api/v1; HttpOnly; SameSite=Lax' +
          (secure ? '; Secure' : '') +
          '; Max-Age=0',
      );
    }
    return MessageBoxRevocationResponse.parse({
      state: 'revoked',
      userId: result.member.userId,
      configVersion: result.member.configVersion.toString(),
    });
  }
}
function headers(request: IncomingMessage): LocalMutationHeaders {
  return {
    cookie: request.headers.cookie,
    authorization: request.headers.authorization,
    origin: request.headers.origin,
    csrfToken: request.headers['x-csrf-token'],
  };
}
function correlation(request: IncomingMessage): string {
  const id = readHttpCorrelation(request);
  if (!id) throw new InternalServerErrorException();
  return id;
}

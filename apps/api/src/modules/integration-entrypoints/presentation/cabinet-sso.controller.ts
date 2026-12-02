import type { IncomingMessage } from 'node:http';
import { CabinetSsoPrivacy } from './cabinet-sso-privacy.js';
import { BadRequestException } from '@nestjs/common';
import {
  Controller,
  Post,
  Get,
  Header,
  Headers,
  Req,
  Body,
  HttpCode,
  Param,
  UseInterceptors,
} from '@nestjs/common';
import {
  MessageBoxCabinetLaunchRequest,
  MessageBoxCabinetRevokeRequest,
  MessageBoxCabinetBootstrapResponse,
  MessageBoxUuid,
  MessageBoxCabinetExchangeRequest,
  MessageBoxCabinetLaunchResponse,
  MessageBoxCabinetExchangeResponse,
  MessageBoxCabinetRevokeResponse,
  MessageBoxCurrentAccessResponse,
} from '@app/contracts';

import { CabinetSsoUseCase } from '../application/cabinet-sso.use-case.js';
import { CabinetBrowserPolicy } from '../application/cabinet-browser-policy.js';
@UseInterceptors(CabinetSsoPrivacy)
@Controller({ path: 'cabinet-sso', version: '1' })
export class CabinetSsoController {
  constructor(
    private readonly useCase: CabinetSsoUseCase,
    private readonly browser: CabinetBrowserPolicy,
  ) {}
  @Get('bootstrap/:reference')
  @Header('Cache-Control', 'no-store')
  @Header('Referrer-Policy', 'no-referrer')
  async bootstrap(@Param('reference') reference: unknown): Promise<unknown> {
    return MessageBoxCabinetBootstrapResponse.parse(
      await this.useCase.bootstrap(parse(MessageBoxUuid, reference)),
    );
  }
  @Post('launch')
  @Header('Cache-Control', 'no-store')
  async launch(@Headers() h: Record<string, unknown>, @Body() raw: unknown): Promise<unknown> {
    return MessageBoxCabinetLaunchResponse.parse(
      await this.useCase.launch(this.headers(h), parse(MessageBoxCabinetLaunchRequest, raw)),
    );
  }
  @Post('exchange')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async exchange(@Headers() h: Record<string, unknown>, @Body() raw: unknown): Promise<unknown> {
    this.browser.require(h['origin']);
    return MessageBoxCabinetExchangeResponse.parse(
      await this.useCase.exchange(this.headers(h), parse(MessageBoxCabinetExchangeRequest, raw)),
    );
  }
  @Get('current')
  @Header('Cache-Control', 'no-store')
  async current(@Req() request: IncomingMessage): Promise<unknown> {
    this.browser.requireCurrent(request);
    return MessageBoxCurrentAccessResponse.parse(
      await this.useCase.current(this.headers(request.headers)),
    );
  }
  @Post('revoke')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async revoke(@Headers() h: Record<string, unknown>, @Body() raw: unknown): Promise<unknown> {
    return MessageBoxCabinetRevokeResponse.parse(
      await this.useCase.revoke(this.headers(h), parse(MessageBoxCabinetRevokeRequest, raw)),
    );
  }
  @Post('logout')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async logout(@Headers() h: Record<string, unknown>): Promise<unknown> {
    this.browser.require(h['origin']);
    return MessageBoxCabinetRevokeResponse.parse(await this.useCase.logout(this.headers(h)));
  }
  private headers(
    h: Record<string, unknown>,
  ): Readonly<{ authorization: unknown; cookie: unknown; origin: unknown }> {
    return { authorization: h['authorization'], cookie: h['cookie'], origin: h['origin'] };
  }
}

function parse<T>(
  schema: Readonly<{
    safeParse: (value: unknown) => { success: true; data: T } | { success: false };
  }>,
  value: unknown,
): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new BadRequestException();
  return result.data;
}

import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  MessageBoxLocalLoginRequest,
  MessageBoxLocalLogoutRequest,
  MessageBoxLocalSessionResponse,
  MessageBoxLocalBootstrapResponse,
  MessageBoxLocalLogoutResponse,
} from '@app/contracts';
import { AppConfig } from '#platform/config/app-config';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import { LocalBrowserAuthentication } from '../application/local-auth.facade.js';
import { LocalAuthenticationUnavailableError } from '../domain/local-auth.js';
import { assertLocalOrigin, readLocalCookie, readBootstrapCookie } from './local-auth.transport.js';

@Controller({ path: 'auth', version: '1' })
export class LocalAuthController {
  constructor(
    private readonly auth: LocalBrowserAuthentication,
    private readonly config: AppConfig,
  ) {}

  @Get('bootstrap')
  async bootstrap(
    @Req() request: IncomingMessage,
    @Res({ passthrough: true }) response: ServerResponse,
  ): Promise<MessageBoxLocalBootstrapResponse> {
    this.origin(request, 'GET');
    const credential = readBootstrapCookie(this.headers(request));
    const result = await this.auth.bootstrapSession(credential, this.trustedIp(request));
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader(
      'Set-Cookie',
      this.cookie('mb_auth_bootstrap', result.credential, '/api/v1/auth'),
    );
    return { state: 'anonymous', csrfToken: result.csrfToken };
  }

  @Get('session')
  async session(
    @Req() request: IncomingMessage,
    @Res({ passthrough: true }) response: ServerResponse,
  ): Promise<MessageBoxLocalSessionResponse> {
    this.origin(request, 'GET');
    response.setHeader('Cache-Control', 'no-store');
    const credential = readLocalCookie(this.headers(request));
    return credential === undefined ? { state: 'anonymous' } : this.auth.restore(credential);
  }

  @Post('login')
  @HttpCode(200)
  async login(
    @Body() input: unknown,
    @Req() request: IncomingMessage,
    @Res({ passthrough: true }) response: ServerResponse,
  ): Promise<MessageBoxLocalSessionResponse> {
    this.origin(request, 'POST');
    const parsed = MessageBoxLocalLoginRequest.safeParse(input);
    if (!parsed.success) throw new BadRequestException('Invalid request.');
    const body = parsed.data;
    const bootstrapCredential = readBootstrapCookie(this.headers(request));
    if (!bootstrapCredential) throw new LocalAuthenticationUnavailableError();
    const predecessorCredential = readLocalCookie(this.headers(request));
    const result = await this.auth.passwordLogin({
      candidateTenantId: body.tenantId,
      email: body.email,
      password: body.password,
      bootstrapCredential,
      csrfToken: request.headers['x-csrf-token'],
      trustedIp: this.trustedIp(request),
      ...(predecessorCredential === undefined ? {} : { predecessorCredential }),
    });
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('Set-Cookie', [
      this.cookie('mb_session', result.credential, '/api/v1'),
      this.cookie('mb_auth_bootstrap', '', '/api/v1/auth', true),
    ]);
    return result.session;
  }

  @Post('logout')
  @HttpCode(200)
  async logout(
    @Body() input: unknown,
    @Req() request: IncomingMessage,
    @Res({ passthrough: true }) response: ServerResponse,
  ): Promise<MessageBoxLocalLogoutResponse> {
    this.origin(request, 'POST');
    const credential = readLocalCookie(this.headers(request));
    response.setHeader('Cache-Control', 'no-store');
    if (!MessageBoxLocalLogoutRequest.safeParse(input).success)
      throw new BadRequestException('Invalid request.');
    if (!credential) throw new LocalAuthenticationUnavailableError();
    await this.auth.passwordLogout({ credential, csrfToken: request.headers['x-csrf-token'] });
    response.setHeader('Set-Cookie', [
      this.cookie('mb_session', '', '/api/v1', true),
      this.cookie('mb_auth_bootstrap', '', '/api/v1/auth', true),
    ]);
    return { state: 'anonymous', revocation: 'confirmed' };
  }

  private origin(request: IncomingMessage, method: 'GET' | 'POST'): void {
    const publicOrigin = this.config.localAuthPublicOrigin;
    if (!publicOrigin || !this.config.localAuthRateKey) throw new DatabaseUnavailableError();
    assertLocalOrigin({ method, origin: request.headers.origin, publicOrigin });
  }
  private trustedIp(request: IncomingMessage): string {
    const ip = request.socket.remoteAddress;
    if (!ip) throw new DatabaseUnavailableError();
    return ip;
  }
  private headers(request: IncomingMessage) {
    return { cookie: request.headers.cookie, authorization: request.headers.authorization };
  }
  private cookie(name: string, value: string, path: string, clear = false): string {
    const secure = this.config.localAuthPublicOrigin?.startsWith('https://') === true;
    return `${name}=${value}; Path=${path}; HttpOnly; SameSite=Lax${secure ? '; Secure' : ''}${clear ? '; Max-Age=0' : ''}`;
  }
}

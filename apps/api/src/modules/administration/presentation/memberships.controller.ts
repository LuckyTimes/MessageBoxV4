import { adminReadHeaders } from '../application/cabinet-credentials.js';
import { AppConfig } from '#platform/config/app-config';
import { ListMembershipsUseCase } from '../application/list-memberships.use-case.js';
import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  Body,
  Controller,
  Header,
  Inject,
  Post,
  Get,
  Query,
  Patch,
  Param,
  Req,
  Res,
  BadRequestException,
  InternalServerErrorException,
} from '@nestjs/common';
import {
  MessageBoxCreateMembershipRequest,
  MessageBoxUpdateMembershipRequest,
  MessageBoxMembershipResponse,
  MessageBoxMembershipDirectoryQuery,
  MessageBoxMembershipDirectoryResponse,
  MessageBoxUuid,
} from '@app/contracts';
import { readHttpCorrelation } from '#platform/http/errors';
import type { MembershipState } from '#modules/identity';
import { MembershipHttpUseCase } from '../application/membership-http.use-case.js';

@Controller({ path: 'memberships', version: '1' })
export class MembershipsController {
  constructor(
    @Inject(MembershipHttpUseCase) private readonly membership: MembershipHttpUseCase,
    @Inject(ListMembershipsUseCase) private readonly directory: ListMembershipsUseCase,
    @Inject(AppConfig) private readonly config: AppConfig,
  ) {}
  @Get()
  @Header('Cache-Control', 'no-store')
  async list(
    @Req() request: IncomingMessage,
    @Query() query: unknown,
  ): Promise<MessageBoxMembershipDirectoryResponse> {
    const parsed = MessageBoxMembershipDirectoryQuery.safeParse(query);
    if (!parsed.success) throw new BadRequestException();
    return MessageBoxMembershipDirectoryResponse.parse(
      await this.directory.execute(headers(request), parsed.data),
    );
  }
  @Post()
  @Header('Cache-Control', 'no-store')
  async create(
    @Req() request: IncomingMessage,
    @Body() body: unknown,
  ): Promise<MessageBoxMembershipResponse> {
    const parsed = MessageBoxCreateMembershipRequest.safeParse(body);
    if (!parsed.success) throw new BadRequestException();
    const result = await this.membership.execute(
      headers(request),
      { kind: 'create', input: parsed.data },
      correlation(request),
    );
    return response(result.member);
  }
  @Patch(':userId')
  @Header('Cache-Control', 'no-store')
  async update(
    @Req() request: IncomingMessage,
    @Param('userId') userId: unknown,
    @Body() body: unknown,
    @Res({ passthrough: true }) httpResponse: ServerResponse,
  ): Promise<MessageBoxMembershipResponse> {
    const parsed = MessageBoxUpdateMembershipRequest.safeParse(body);
    const target = MessageBoxUuid.safeParse(userId);
    if (!parsed.success || !target.success) throw new BadRequestException();
    const result = await this.membership.execute(
      headers(request),
      { kind: 'update', userId: target.data.toLowerCase(), input: parsed.data },
      correlation(request),
    );
    if (result.expireSession) {
      const secure = this.config.localAuthPublicOrigin?.startsWith('https://') === true;
      httpResponse.setHeader(
        'Set-Cookie',
        'mb_session=; Path=/api/v1; HttpOnly; SameSite=Lax' +
          (secure ? '; Secure' : '') +
          '; Max-Age=0',
      );
    }
    return response(result.member);
  }
}
function headers(request: IncomingMessage) {
  return {
    ...adminReadHeaders(request),
    origin: request.headers.origin,
    csrfToken: request.headers['x-csrf-token'],
  };
}
function correlation(request: IncomingMessage): string {
  const id = readHttpCorrelation(request);
  if (!id) throw new InternalServerErrorException();
  return id;
}
function response(member: MembershipState): MessageBoxMembershipResponse {
  return MessageBoxMembershipResponse.parse({
    id: member.userId,
    email: member.email,
    name: member.name,
    role: member.role,
    enabled: member.userEnabled && member.membershipEnabled,
    hasOwnerGrant: member.hasOwnerGrant,
    configVersion: member.configVersion.toString(),
  });
}
